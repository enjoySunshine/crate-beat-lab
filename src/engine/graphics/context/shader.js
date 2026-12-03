import {
  AffineMatrix,
  Color,
  ExcaliburGraphicsContextWebGL,
  ImageSourceAttributeConstants,
  Logger,
  parseImageFiltering,
  parseImageWrapping,
  Vector,
  Vector3,
  Vector4
} from "../../index.js";
import { Matrix } from "../../math/matrix.js";
import { watch } from "../../util/watch.js";
import { UniformBuffer } from "./uniform-buffer.js";
import { getAttributeComponentSize, getAttributePointerType } from "./webgl-util.js";
function glTypeToUniformTypeName(gl, glType) {
  switch (glType) {
    case gl.FLOAT: {
      return "uniform1f";
    }
    case gl.FLOAT_VEC2: {
      return "uniform2f";
    }
    case gl.FLOAT_VEC3: {
      return "uniform3f";
    }
    case gl.FLOAT_VEC4: {
      return "uniform4f";
    }
    case gl.INT: {
      return "uniform1i";
    }
    case gl.INT_VEC2: {
      return "uniform2i";
    }
    case gl.INT_VEC3: {
      return "uniform3i";
    }
    case gl.INT_VEC4: {
      return "uniform4i";
    }
    case gl.BOOL: {
      return "uniform1i";
    }
    case gl.BOOL_VEC2: {
      return "uniform2i";
    }
    case gl.BOOL_VEC3: {
      return "uniform3i";
    }
    case gl.BOOL_VEC4: {
      return "uniform4i";
    }
    case gl.FLOAT_MAT2: {
      return "uniformMatrix2fv";
    }
    case gl.FLOAT_MAT3: {
      return "uniformMatrix3fv";
    }
    case gl.FLOAT_MAT4: {
      return "uniformMatrix4fv";
    }
    case gl.SAMPLER_2D: {
      return "uniform1i";
    }
    case gl.SAMPLER_CUBE: {
      return "uniform1i";
    }
    case gl.UNSIGNED_INT: {
      return "uniform1ui";
    }
    case gl.UNSIGNED_INT_VEC2: {
      return "uniform2ui";
    }
    case gl.UNSIGNED_INT_VEC3: {
      return "uniform3ui";
    }
    case gl.UNSIGNED_INT_VEC4: {
      return "uniform4ui";
    }
    case gl.FLOAT_MAT2x3: {
      return "uniformMatrix2x3fv";
    }
    case gl.FLOAT_MAT2x4: {
      return "uniformMatrix2x4fv";
    }
    case gl.FLOAT_MAT3x2: {
      return "uniformMatrix3x2fv";
    }
    case gl.FLOAT_MAT3x4: {
      return "uniformMatrix3x4fv";
    }
    case gl.FLOAT_MAT4x2: {
      return "uniformMatrix4x2fv";
    }
    case gl.FLOAT_MAT4x3: {
      return "uniformMatrix4x3fv";
    }
    case gl.SAMPLER_2D_ARRAY: {
      return "uniform1i";
    }
    case gl.SAMPLER_2D_ARRAY_SHADOW: {
      return "uniform1i";
    }
    case gl.SAMPLER_CUBE_SHADOW: {
      return "uniform1i";
    }
    case gl.INT_SAMPLER_2D: {
      return "uniform1i";
    }
    case gl.INT_SAMPLER_3D: {
      return "uniform1i";
    }
    case gl.INT_SAMPLER_CUBE: {
      return "uniform1i";
    }
    case gl.INT_SAMPLER_2D_ARRAY: {
      return "uniform1i";
    }
    case gl.UNSIGNED_INT_SAMPLER_2D: {
      return "uniform1i";
    }
    case gl.SAMPLER_3D: {
      return "uniform1i";
    }
    case gl.SAMPLER_2D_SHADOW: {
      return "uniform1i";
    }
    case gl.UNSIGNED_INT_SAMPLER_3D: {
      return "uniform1i";
    }
    case gl.UNSIGNED_INT_SAMPLER_CUBE: {
      return "uniform1i";
    }
    case gl.UNSIGNED_INT_SAMPLER_2D_ARRAY: {
      return "uniform1i";
    }
    default: {
      throw new Error(`Unknown uniform type: ${glType}`);
    }
  }
}
class Shader {
  /**
   * Create a shader program in excalibur
   * @param options specify shader vertex and fragment source
   */
  constructor(options) {
    this.name = "anonymous shader";
    this._logger = Logger.getInstance();
    this._textures = /* @__PURE__ */ new Map();
    this.attributes = {};
    this._uniforms = {};
    this._uniformBuffers = {};
    this._uniformBufferBindingPoints = {};
    this._uniformBlockIndexCache = {};
    this._uniformBlockBindingSet = {};
    this._nextUniformBufferBindingPoint = 0;
    this._affineMatrixCache = new Float32Array(16);
    this._compiled = false;
    this._dirtyUniforms = true;
    this._startingTextureSlot = 0;
    /**
     * Set uniforms key value pairs
     */
    this.uniforms = watch({}, () => this.flagUniformsDirty());
    /**
     * Set images to load into the shader as a sampler2d
     */
    this.images = {};
    const { name, graphicsContext, vertexSource, fragmentSource, onPreLink, onPostCompile, uniforms, images, startingTextureSlot } = options;
    this.name = name ?? this.name;
    if (!(graphicsContext instanceof ExcaliburGraphicsContextWebGL)) {
      throw new Error(`ExcaliburGraphicsContext provided to a shader ${this.name} must be WebGL`);
    }
    this._gl = graphicsContext.__gl;
    this._startingTextureSlot = startingTextureSlot ?? this._startingTextureSlot;
    this._maxTextureSlots = this._gl.getParameter(this._gl.MAX_TEXTURE_IMAGE_UNITS);
    this.vertexSource = vertexSource;
    this.fragmentSource = fragmentSource;
    this.uniforms = watch(uniforms ?? this.uniforms, () => this.flagUniformsDirty());
    this.images = images ?? this.images;
    const keys = Object.keys(this.images);
    if (keys.length > this._maxTextureSlots - this._startingTextureSlot) {
      this._logger.warn(
        `Max number texture slots ${this._maxTextureSlots} have been reached for material "${this.name}", no more textures will be uploaded due to hardware constraints.`
      );
    }
    this._textureLoader = graphicsContext.textureLoader;
    this._onPreLink = onPreLink;
    this._onPostCompile = onPostCompile;
  }
  static {
    this._ACTIVE_SHADER_INSTANCE = null;
  }
  static {
    /**
     * Indexed UNIFORM_BUFFER binding points are global state of the GL context (shared by every program), so what is
     * currently bound at each point is tracked per context, not per shader.
     */
    this._BOUND_BUFFER_BASE = /* @__PURE__ */ new WeakMap();
  }
  _getBoundBufferBase() {
    let bound = Shader._BOUND_BUFFER_BASE.get(this._gl);
    if (!bound) {
      bound = /* @__PURE__ */ new Map();
      Shader._BOUND_BUFFER_BASE.set(this._gl, bound);
    }
    return bound;
  }
  /**
   * Flags uniforms need to be re-uploaded on the next call to .use()
   */
  flagUniformsDirty() {
    this._dirtyUniforms = true;
  }
  /**
   * Returns whether the shader is compiled
   */
  get compiled() {
    return this._compiled;
  }
  /**
   * Deletes the webgl program from the gpu
   */
  dispose() {
    if (!this._gl) {
      return;
    }
    const gl = this._gl;
    gl.deleteProgram(this.program);
    for (const buffer of Object.values(this._uniformBuffers)) {
      buffer.dispose();
    }
    this._uniformBuffers = {};
    this._uniformBlockIndexCache = {};
    this._uniformBlockBindingSet = {};
    this._uniformBufferBindingPoints = {};
    this._nextUniformBufferBindingPoint = 0;
    this._textures.clear();
    this._gl = null;
  }
  /**
   * Binds the shader program
   */
  use() {
    if (!this._gl) {
      throw new Error(`Shader "${this.name}" has been disposed and cannot be used. Create a new shader instance.`);
    }
    const gl = this._gl;
    gl.useProgram(this.program);
    Shader._ACTIVE_SHADER_INSTANCE = this;
    if (this._dirtyUniforms) {
      this._setUniforms();
      this._dirtyUniforms = false;
    }
    this._bindUniformBuffers();
    this._setImages();
  }
  /**
   * (Re)binds this shader's uniform buffers to their binding points if something else is bound there
   */
  _bindUniformBuffers() {
    const names = Object.keys(this._uniformBuffers);
    if (!names.length) {
      return;
    }
    const gl = this._gl;
    const bound = this._getBoundBufferBase();
    for (const name of names) {
      const bindingPoint = this._uniformBufferBindingPoints[name];
      const buffer = this._uniformBuffers[name].buffer;
      if (bindingPoint !== void 0 && bound.get(bindingPoint) !== buffer) {
        gl.bindBufferBase(gl.UNIFORM_BUFFER, bindingPoint, buffer);
        bound.set(bindingPoint, buffer);
      }
    }
  }
  unuse() {
    if (!this._gl) {
      return;
    }
    const gl = this._gl;
    Shader._ACTIVE_SHADER_INSTANCE = null;
    gl.useProgram(null);
  }
  get isCurrentlyBound() {
    return Shader._ACTIVE_SHADER_INSTANCE === this;
  }
  _setUniforms() {
    const gl = this._gl;
    const entries = Object.entries(this.uniforms);
    for (const [key, value] of entries) {
      const uniform = this._uniforms[key];
      if (value instanceof Float32Array) {
        const blockIndex = this._getUniformBlockIndex(key);
        if (blockIndex !== gl.INVALID_INDEX) {
          this.setUniformBuffer(key, value);
        } else if (uniform) {
          let typeName = glTypeToUniformTypeName(gl, uniform.glType);
          if (typeName.startsWith("uniformMatrix")) {
            this.trySetUniform(typeName, key, false, value);
          } else {
            if (!typeName.endsWith("v")) {
              typeName = typeName + "v";
            }
            this.trySetUniform(typeName, key, value);
          }
        } else {
          this.trySetUniformFloatArray(key, value);
        }
      } else if (Array.isArray(value) && value[0] instanceof Float32Array && typeof value[1] === "number") {
        this.setUniformBuffer(key, value[0], value[1]);
      } else if (typeof value === "number") {
        if (!uniform) {
          this.trySetUniformFloat(key, value);
        } else {
          const typeName = glTypeToUniformTypeName(gl, uniform.glType);
          if (typeName === "uniform1i") {
            this.trySetUniformInt(key, ~~value);
          } else if (typeName === "uniform1ui") {
            this.trySetUniform("uniform1ui", key, value >>> 0);
          } else {
            this.trySetUniformFloat(key, value);
          }
        }
      } else if (typeof value === "boolean") {
        this.trySetUniformBoolean(key, value);
      } else if (value instanceof Vector) {
        if (uniform?.glType === gl.FLOAT_VEC3) {
          this.trySetUniform("uniform3f", key, value.x, value.y, 0);
        } else if (uniform?.glType === gl.FLOAT_VEC4) {
          this.trySetUniform("uniform4f", key, value.x, value.y, 0, 0);
        } else {
          this.trySetUniformFloatVector(key, value);
        }
      } else if (value instanceof Vector3) {
        if (uniform?.glType === gl.FLOAT_VEC3) {
          this.trySetUniform("uniform3f", key, value.x, value.y, value.z);
        } else if (uniform?.glType === gl.FLOAT_VEC4) {
          this.trySetUniform("uniform4f", key, value.x, value.y, value.z, 0);
        } else {
          this.trySetUniformFloatVector3(key, value);
        }
      } else if (value instanceof Vector4) {
        if (uniform?.glType === gl.FLOAT_VEC4) {
          this.trySetUniform("uniform4f", key, value.x, value.y, value.z, value.w);
        } else {
          this.trySetUniformFloatVector4(key, value);
        }
      } else if (value instanceof Color) {
        this.trySetUniformFloatColor(key, value);
      } else if (value instanceof AffineMatrix) {
        this.setUniformAffineMatrix(key, value);
      } else if (value instanceof Matrix) {
        this.setUniformMatrix(key, value);
      } else {
        if (uniform) {
          const typeName = glTypeToUniformTypeName(gl, uniform.glType);
          this.trySetUniform(typeName, key, value);
        } else {
          this._logger.warnOnce(
            `Could not locate uniform named ${key}, this can happen if the uniform is unused in the shader code some GPUs will remove this as an optimization.`
          );
        }
      }
    }
  }
  _loadImageSource(image) {
    const imageElement = image.image;
    const maybeFiltering = imageElement.getAttribute(ImageSourceAttributeConstants.Filtering);
    const filtering = maybeFiltering ? parseImageFiltering(maybeFiltering) : null;
    const wrapX = parseImageWrapping(imageElement.getAttribute(ImageSourceAttributeConstants.WrappingX));
    const wrapY = parseImageWrapping(imageElement.getAttribute(ImageSourceAttributeConstants.WrappingY));
    const force = imageElement.getAttribute("forceUpload") === "true" ? true : false;
    const texture = this._textureLoader.load(
      imageElement,
      {
        filtering,
        wrapping: { x: wrapX, y: wrapY }
      },
      force
    );
    imageElement.removeAttribute("forceUpload");
    if (texture && !this._textures.has(image)) {
      this._textures.set(image, texture);
    }
    return texture;
  }
  _setImages(suppressWarning = false) {
    const gl = this._gl;
    let textureSlot = this._startingTextureSlot;
    for (const [textureName, image] of Object.entries(this.images)) {
      if (!image.isLoaded) {
        if (!suppressWarning) {
          this._logger.warnOnce(
            `Image named ${textureName} in not loaded, nothing will be uploaded to the shader. Did you forget to add this to a loader? https://excaliburjs.com/docs/loaders/`
          );
        }
        continue;
      }
      if (textureSlot >= this._maxTextureSlots) {
        if (!suppressWarning) {
          this._logger.warnOnce(
            `Max number texture slots ${this._maxTextureSlots} have been reached for material "${this.name}", no more textures will be uploaded due to hardware constraints.`
          );
        }
        break;
      }
      const texture = this._loadImageSource(image);
      if (!texture) {
        if (!suppressWarning) {
          this._logger.warnOnce(`Image ${textureName} (${image.image.src}) could not be loaded for some reason in shader ${this.name}`);
        }
        continue;
      }
      gl.activeTexture(gl.TEXTURE0 + textureSlot);
      gl.bindTexture(gl.TEXTURE_2D, texture);
      this.trySetUniformInt(textureName, textureSlot);
      textureSlot++;
    }
  }
  /**
   * Compile the current shader against a webgl context
   */
  compile() {
    if (this._compiled) {
      return this.program;
    }
    const gl = this._gl;
    const vertexShader = this._compileShader(gl, this.vertexSource, gl.VERTEX_SHADER);
    const fragmentShader = this._compileShader(gl, this.fragmentSource, gl.FRAGMENT_SHADER);
    this.program = this._createProgram(gl, vertexShader, fragmentShader);
    const attributes = this.getAttributeDefinitions();
    for (const attribute of attributes) {
      this.attributes[attribute.name] = attribute;
    }
    const uniforms = this.getUniformDefinitions();
    for (const uniform of uniforms) {
      this._uniforms[uniform.name] = uniform;
    }
    this._compiled = true;
    if (this._onPostCompile) {
      this._onPostCompile(this);
    }
    gl.useProgram(this.program);
    Shader._ACTIVE_SHADER_INSTANCE = this;
    if (this._dirtyUniforms) {
      this._setUniforms();
      this._dirtyUniforms = false;
    }
    this._setImages(true);
    this.unuse();
    return this.program;
  }
  /**
   * Get's the uniform definitons
   */
  getUniformDefinitions() {
    const gl = this._gl;
    const uniformCount = gl.getProgramParameter(this.program, gl.ACTIVE_UNIFORMS);
    const uniforms = [];
    for (let i = 0; i < uniformCount; i++) {
      const uniform = gl.getActiveUniform(this.program, i);
      const uniformLocation = gl.getUniformLocation(this.program, uniform.name);
      if (uniformLocation === null) {
        continue;
      }
      uniforms.push({
        name: uniform.name,
        glType: uniform.type,
        location: uniformLocation
      });
    }
    return uniforms;
  }
  getAttributeDefinitions() {
    const gl = this._gl;
    const attributeCount = gl.getProgramParameter(this.program, gl.ACTIVE_ATTRIBUTES);
    const attributes = [];
    for (let i = 0; i < attributeCount; i++) {
      const attribute = gl.getActiveAttrib(this.program, i);
      const attributeLocation = gl.getAttribLocation(this.program, attribute.name);
      attributes.push({
        name: attribute.name,
        glType: getAttributePointerType(gl, attribute.type),
        size: getAttributeComponentSize(gl, attribute.type),
        location: attributeLocation,
        normalized: false
      });
    }
    return attributes;
  }
  addImageSource(samplerName, image) {
    const keys = Object.keys(this.images);
    if (keys.length < this._maxTextureSlots) {
      this.images[samplerName] = image;
    } else {
      this._logger.warn(
        `Max number texture slots ${this._maxTextureSlots} have been reached for material "${this.name}", no more textures will be uploaded due to hardware constraints.`
      );
    }
  }
  removeImageSource(samplerName) {
    const image = this.images[samplerName];
    if (image) {
      this._textureLoader.delete(image.image);
      delete this.images[samplerName];
    }
  }
  /**
   * Set a texture in a gpu texture slot
   * @param slotNumber
   * @param texture
   */
  setTexture(slotNumber, texture) {
    const gl = this._gl;
    gl.activeTexture(gl.TEXTURE0 + slotNumber);
    gl.bindTexture(gl.TEXTURE_2D, texture);
  }
  _getUniformBlockIndex(name) {
    if (this._uniformBlockIndexCache[name] !== void 0) {
      return this._uniformBlockIndexCache[name];
    }
    const index = this._gl.getUniformBlockIndex(this.program, name);
    this._uniformBlockIndexCache[name] = index;
    return index;
  }
  /**
   * Set a uniform buffer block with a Float32Array
   * @param name The of the binding block
   * @param data Float32Array
   * @param [bindingPoint]
   */
  setUniformBuffer(name, data, bindingPoint) {
    if (!this._compiled) {
      throw Error(`Must compile shader before setting a uniform block ${name}`);
    }
    if (!this.isCurrentlyBound) {
      throw Error(
        "Currently accessed shader instance is not the current active shader in WebGL, must call `shader.use()` before setting uniforms"
      );
    }
    const gl = this._gl;
    const index = this._getUniformBlockIndex(name);
    if (index === gl.INVALID_INDEX) {
      this._logger.warnOnce(`Invalid block name ${name}`);
      return;
    }
    if (bindingPoint === void 0) {
      if (this._uniformBufferBindingPoints[name] !== void 0) {
        bindingPoint = this._uniformBufferBindingPoints[name];
      } else {
        bindingPoint = this._nextUniformBufferBindingPoint++;
      }
    } else if (this._uniformBufferBindingPoints[name] !== bindingPoint) {
      this._uniformBlockBindingSet[name] = false;
    }
    this._uniformBufferBindingPoints[name] = bindingPoint;
    let uniformBuffer;
    if (this._uniformBuffers[name]) {
      uniformBuffer = this._uniformBuffers[name];
      if (data.length > uniformBuffer.bufferData.length) {
        uniformBuffer.dispose();
        uniformBuffer = new UniformBuffer({
          gl,
          data: new Float32Array(data)
        });
        this._uniformBuffers[name] = uniformBuffer;
      } else {
        uniformBuffer.bufferData.set(data);
        uniformBuffer.upload(data.length);
      }
    } else {
      uniformBuffer = new UniformBuffer({
        gl,
        data: new Float32Array(data)
      });
      this._uniformBuffers[name] = uniformBuffer;
    }
    if (!this._uniformBlockBindingSet[name]) {
      gl.uniformBlockBinding(this.program, index, bindingPoint);
      this._uniformBlockBindingSet[name] = true;
    }
    const bound = this._getBoundBufferBase();
    if (bound.get(bindingPoint) !== uniformBuffer.buffer) {
      gl.bindBufferBase(gl.UNIFORM_BUFFER, bindingPoint, uniformBuffer.buffer);
      bound.set(bindingPoint, uniformBuffer.buffer);
    }
  }
  trySetUniformBuffer(name, data, bindingPoint) {
    if (!this._compiled) {
      this._logger.warn(`Must compile shader before setting a uniform block ${name} at binding point ${bindingPoint}`);
      return false;
    }
    if (!this.isCurrentlyBound) {
      this._logger.warn(
        "Currently accessed shader instance is not the current active shader in WebGL, must call `shader.use()` before setting uniforms"
      );
      return false;
    }
    const gl = this._gl;
    const index = this._getUniformBlockIndex(name);
    if (index !== gl.INVALID_INDEX) {
      this.setUniformBuffer(name, data, bindingPoint);
      return true;
    }
    return false;
  }
  /**
   * Set an integer uniform for the current shader
   *
   * **Important** Must call ex.Shader.use() before setting a uniform!
   * @param name
   * @param value
   */
  setUniformInt(name, value) {
    this.setUniform("uniform1i", name, ~~value);
  }
  /**
   * Set an integer uniform for the current shader, WILL NOT THROW on error.
   *
   * **Important** Must call ex.Shader.use() before setting a uniform!
   * @param name
   * @param value
   */
  trySetUniformInt(name, value) {
    return this.trySetUniform("uniform1i", name, ~~value);
  }
  /**
   * Set an integer array uniform for the current shader
   *
   * **Important** Must call ex.Shader.use() before setting a uniform!
   * @param name
   * @param value
   */
  setUniformIntArray(name, value) {
    this.setUniform("uniform1iv", name, value);
  }
  /**
   * Set an integer array uniform for the current shader, WILL NOT THROW on error.
   *
   * **Important** Must call ex.Shader.use() before setting a uniform!
   * @param name
   * @param value
   */
  trySetUniformIntArray(name, value) {
    return this.trySetUniform("uniform1iv", name, value);
  }
  /**
   * Set a boolean uniform for the current shader
   *
   * **Important** Must call ex.Shader.use() before setting a uniform!
   * @param name
   * @param value
   */
  setUniformBoolean(name, value) {
    this.setUniform("uniform1i", name, value ? 1 : 0);
  }
  /**
   * Set a boolean uniform for the current shader, WILL NOT THROW on error.
   *
   * **Important** Must call ex.Shader.use() before setting a uniform!
   * @param name
   * @param value
   */
  trySetUniformBoolean(name, value) {
    return this.trySetUniform("uniform1i", name, value ? 1 : 0);
  }
  /**
   * Set a float uniform for the current shader
   *
   * **Important** Must call ex.Shader.use() before setting a uniform!
   * @param name
   * @param value
   */
  setUniformFloat(name, value) {
    this.setUniform("uniform1f", name, value);
  }
  /**
   * Set a float uniform for the current shader, WILL NOT THROW on error.
   *
   * **Important** Must call ex.Shader.use() before setting a uniform!
   * @param name
   * @param value
   */
  trySetUniformFloat(name, value) {
    return this.trySetUniform("uniform1f", name, value);
  }
  /**
   * Set a float array uniform for the current shader
   *
   * **Important** Must call ex.Shader.use() before setting a uniform!
   * @param name
   * @param value
   */
  setUniformFloatArray(name, value) {
    this.setUniform("uniform1fv", name, value);
  }
  /**
   * Set a float array uniform for the current shader, WILL NOT THROW on error.
   *
   * **Important** Must call ex.Shader.use() before setting a uniform!
   * @param name
   * @param value
   */
  trySetUniformFloatArray(name, value) {
    return this.trySetUniform("uniform1fv", name, value);
  }
  /**
   * Set a {@apilink Vector} uniform for the current shader
   *
   * **Important** Must call ex.Shader.use() before setting a uniform!
   * @param name
   * @param value
   */
  setUniformFloatVector(name, value) {
    this.setUniform("uniform2f", name, value.x, value.y);
  }
  /**
   * Set a {@apilink Vector} uniform for the current shader, WILL NOT THROW on error.
   *
   * **Important** Must call ex.Shader.use() before setting a uniform!
   * @param name
   * @param value
   */
  trySetUniformFloatVector(name, value) {
    return this.trySetUniform("uniform2f", name, value.x, value.y);
  }
  /**
   * Set a {@apilink Vector3} uniform for the current shader
   * **Important** Must call ex.Shader.use() before setting a uniform!
   * @param name
   * @param value
   */
  setUniformFloatVector3(name, value) {
    this.setUniform("uniform3f", name, value.x, value.y, value.z);
  }
  /**
   * Set a {@apilink Vector3} uniform for the current shader, WILL NOT THROW on error.
   * **Important** Must call ex.Shader.use() before setting a uniform!
   * @param name
   * @param value
   * @returns
   */
  trySetUniformFloatVector3(name, value) {
    return this.trySetUniform("uniform3f", name, value.x, value.y, value.z);
  }
  /**
   * Set a {@apilink Vector4} uniform for the current shader
   * **Important** Must call ex.Shader.use() before setting a uniform!
   * @param name
   * @param value
   */
  setUniformFloatVector4(name, value) {
    this.setUniform("uniform4f", name, value.x, value.y, value.z, value.w);
  }
  /**
   * Set a {@apilink Vector4} uniform for the current shader, WILL NOT THROW on error.
   * **Important** Must call ex.Shader.use() before setting a uniform!
   * @param name
   * @param value
   * @returns
   */
  trySetUniformFloatVector4(name, value) {
    return this.trySetUniform("uniform4f", name, value.x, value.y, value.z, value.w);
  }
  /**
   * Set a {@apilink Color} uniform for the current shader
   *
   * **Important** Must call ex.Shader.use() before setting a uniform!
   * @param name
   * @param value
   */
  setUniformFloatColor(name, value) {
    this.setUniform("uniform4f", name, ...value.toFloatArray());
  }
  /**
   * Set a {@apilink Color} uniform for the current shader, WILL NOT THROW on error.
   *
   * **Important** Must call ex.Shader.use() before setting a uniform!
   * @param name
   * @param value
   */
  trySetUniformFloatColor(name, value) {
    return this.trySetUniform("uniform4f", name, ...value.toFloatArray());
  }
  /**
   * Set an {@apilink Matrix} uniform for the current shader
   *
   * **Important** Must call ex.Shader.use() before setting a uniform!
   * @param name
   * @param value
   */
  setUniformMatrix(name, value) {
    this.setUniform("uniformMatrix4fv", name, false, value.data);
  }
  setUniformAffineMatrix(name, value) {
    const m = this._affineMatrixCache;
    {
      m[0] = value.data[0];
      m[1] = value.data[1];
      m[2] = 0;
      m[3] = 0;
      m[4] = value.data[2];
      m[5] = value.data[3];
      m[6] = 0;
      m[7] = 0;
      m[8] = 0;
      m[9] = 0;
      m[10] = 1;
      m[11] = 0;
      m[12] = value.data[4];
      m[13] = value.data[5];
      m[14] = 0;
      m[15] = 1;
    }
    this.setUniform("uniformMatrix4fv", name, false, m);
  }
  /**
   * Set an {@apilink Matrix} uniform for the current shader, WILL NOT THROW on error.
   *
   * **Important** Must call ex.Shader.use() before setting a uniform!
   * @param name
   * @param value
   */
  trySetUniformMatrix(name, value) {
    return this.trySetUniform("uniformMatrix4fv", name, false, value.data);
  }
  /**
   * Set any available uniform type in webgl
   *
   * For example setUniform('uniformMatrix2fv', 'u_my2x2_mat`, ...);
   */
  setUniform(uniformType, name, ...value) {
    if (!this._compiled) {
      throw Error(`Must compile shader before setting a uniform ${uniformType}:${name}`);
    }
    if (!this.isCurrentlyBound) {
      throw Error(
        "Currently accessed shader instance is not the current active shader in WebGL, must call `shader.use()` before setting uniforms"
      );
    }
    const gl = this._gl;
    const cached = this._uniforms[name];
    const location = cached?.location ?? gl.getUniformLocation(this.program, name);
    if (location !== null) {
      const args = [location, ...value];
      this._gl[uniformType].apply(this._gl, args);
    } else {
      throw Error(
        `Uniform ${uniformType}:${name} doesn't exist or is not used in the shader source code, unused uniforms are optimized away by most browsers`
      );
    }
  }
  /**
   * Set any available uniform type in webgl. Will try to set the uniform, will return false if the uniform didn't exist,
   * true if it was set.
   *
   * WILL NOT THROW on error
   *
   * For example setUniform('uniformMatrix2fv', 'u_my2x2_mat`, ...);
   *
   */
  trySetUniform(uniformType, name, ...value) {
    if (!this._compiled) {
      this._logger.warn(`Must compile shader before setting a uniform ${uniformType}:${name}`);
      return false;
    }
    if (!this.isCurrentlyBound) {
      this._logger.warn(
        "Currently accessed shader instance is not the current active shader in WebGL, must call `shader.use()` before setting uniforms"
      );
      return false;
    }
    const gl = this._gl;
    const cached = this._uniforms[name];
    const location = cached?.location ?? gl.getUniformLocation(this.program, name);
    if (location !== null) {
      const args = [location, ...value];
      this._gl[uniformType].apply(this._gl, args);
    } else {
      return false;
    }
    return true;
  }
  _createProgram(gl, vertexShader, fragmentShader) {
    const program = gl.createProgram();
    if (program === null) {
      throw Error("Could not create graphics shader program");
    }
    gl.attachShader(program, vertexShader);
    gl.attachShader(program, fragmentShader);
    if (this._onPreLink) {
      this._onPreLink(program);
    }
    gl.linkProgram(program);
    const success = gl.getProgramParameter(program, gl.LINK_STATUS);
    if (!success) {
      gl.deleteShader(vertexShader);
      gl.deleteShader(fragmentShader);
      throw Error(`Could not link the program: [${gl.getProgramInfoLog(program)}]`);
    }
    gl.deleteShader(vertexShader);
    gl.deleteShader(fragmentShader);
    return program;
  }
  _compileShader(gl, source, type) {
    const typeName = gl.VERTEX_SHADER === type ? "vertex" : "fragment";
    const shader = gl.createShader(type);
    if (shader === null) {
      throw Error(`Could not build shader: [${source}]`);
    }
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    const success = gl.getShaderParameter(shader, gl.COMPILE_STATUS);
    if (!success) {
      const errorInfo = gl.getShaderInfoLog(shader);
      throw Error(`Could not compile ${typeName} shader:

${errorInfo}${this._processSourceForError(source, errorInfo)}`);
    }
    return shader;
  }
  _processSourceForError(source, errorInfo) {
    if (!source) {
      return errorInfo;
    }
    const lines = source.split("\n");
    const errorLineStart = errorInfo.search(/\d+:\d+/);
    if (errorLineStart === -1) {
      return "\n\nSource:\n" + lines.map((l, i) => `${i + 1}: ${l}`).join("\n");
    }
    const errorLineEnd = errorInfo.indexOf(" ", errorLineStart);
    const endIdx = errorLineEnd === -1 ? errorInfo.length : errorLineEnd;
    const [_, error2] = errorInfo.slice(errorLineStart, endIdx).split(":").map((v) => Number(v));
    for (let i = 0; i < lines.length; i++) {
      lines[i] = `${i + 1}: ${lines[i]}${error2 === i + 1 ? " <----- ERROR!" : ""}`;
    }
    return "\n\nSource:\n" + lines.join("\n");
  }
}
export {
  Shader,
  glTypeToUniformTypeName
};
