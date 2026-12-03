import { Resource } from "./resource.js";
import { SpriteSheet } from "../graphics/sprite-sheet.js";
import { Animation } from "../graphics/animation.js";
import { ImageSource } from "../graphics/image-source.js";
class Gif {
  /**
   * @param path       Path to the image resource
   * @param bustCache  Optionally load texture with cache busting
   */
  constructor(path, bustCache = false) {
    this.path = path;
    /**
     * The width of the texture in pixels
     */
    this.width = 0;
    /**
     * The height of the texture in pixels
     */
    this.height = 0;
    this._images = [];
    this.data = [];
    this._sprites = [];
    this._resource = new Resource(path, "arraybuffer", bustCache);
  }
  /**
   * Should excalibur add a cache busting querystring? By default false.
   * Must be set before loading
   */
  get bustCache() {
    return this._resource.bustCache;
  }
  set bustCache(val) {
    this._resource.bustCache = val;
  }
  /**
   * Begins loading the texture and returns a promise to be resolved on completion
   */
  async load() {
    const arraybuffer = await this._resource.load();
    this._stream = new Stream(arraybuffer);
    this._gif = new GifParser(this._stream);
    const images = this._gif.images.map((i) => new ImageSource(i.src, false));
    await Promise.all(images.map((t) => t.load()));
    this.data = this._images = images;
    this._sprites = this._images.map((image) => {
      return image.toSprite();
    });
    return this.data;
  }
  get isLoaded() {
    return this.data.length > 0;
  }
  /**
   * Return a frame of the gif as a sprite by id
   * @param id
   */
  toSprite(id = 0) {
    return this._sprites[id] ?? null;
  }
  /**
   * Return the gif as a spritesheet
   */
  toSpriteSheet() {
    const sprites = this._sprites;
    if (sprites.length) {
      return new SpriteSheet({ sprites });
    }
    return null;
  }
  /**
   * Transform the GIF into an animation with duration per frame
   * @param durationPerFrame Optionally override duration per frame
   */
  toAnimation(durationPerFrame) {
    const images = this._gif?.images;
    if (images?.length) {
      const frames = images.map((image, index) => {
        return {
          graphic: this._sprites[index],
          duration: this._gif?.frames[index].delay || void 0
        };
      });
      this._animation = new Animation({
        frames,
        frameDuration: durationPerFrame
      });
      return this._animation;
    }
    return null;
  }
  get readCheckBytes() {
    return this._gif?.checkBytes ?? [];
  }
}
const bitsToNum = (ba) => {
  return ba.reduce(function(s, n) {
    return s * 2 + n;
  }, 0);
};
const byteToBitArr = (bite) => {
  const a = [];
  for (let i = 7; i >= 0; i--) {
    a.push(!!(bite & 1 << i));
  }
  return a;
};
class Stream {
  constructor(dataArray) {
    this.len = 0;
    this.position = 0;
    this.readByte = () => {
      if (this.position >= this.data.byteLength) {
        throw new Error("Attempted to read past end of stream.");
      }
      return this.data[this.position++];
    };
    this.readBytes = (n) => {
      const bytes = [];
      for (let i = 0; i < n; i++) {
        bytes.push(this.readByte());
      }
      return bytes;
    };
    this.read = (n) => {
      let s = "";
      for (let i = 0; i < n; i++) {
        s += String.fromCharCode(this.readByte());
      }
      return s;
    };
    this.readUnsigned = () => {
      const a = this.readBytes(2);
      return (a[1] << 8) + a[0];
    };
    this.data = new Uint8Array(dataArray);
    this.len = this.data.byteLength;
    if (this.len === 0) {
      throw new Error("No data loaded from file");
    }
  }
}
const lzwDecode = function(minCodeSize, data) {
  let pos = 0;
  const readCode = function(size) {
    let code2 = 0;
    for (let i = 0; i < size; i++) {
      if (data.charCodeAt(pos >> 3) & 1 << (pos & 7)) {
        code2 |= 1 << i;
      }
      pos++;
    }
    return code2;
  };
  const output = [];
  const clearCode = 1 << minCodeSize;
  const eoiCode = clearCode + 1;
  let codeSize = minCodeSize + 1;
  let dict = [];
  const clear = function() {
    dict = [];
    codeSize = minCodeSize + 1;
    for (let i = 0; i < clearCode; i++) {
      dict[i] = [i];
    }
    dict[clearCode] = [];
    dict[eoiCode] = null;
  };
  let code = 0;
  let last = 0;
  while (true) {
    last = code;
    code = readCode(codeSize);
    if (code === clearCode) {
      clear();
      continue;
    }
    if (code === eoiCode) {
      break;
    }
    if (code < dict.length) {
      if (last !== clearCode) {
        dict.push(dict[last].concat(dict[code][0]));
      }
    } else {
      if (code !== dict.length) {
        throw new Error("Invalid LZW code.");
      }
      dict.push(dict[last].concat(dict[last][0]));
    }
    output.push.apply(output, dict[code]);
    if (dict.length === 1 << codeSize && codeSize < 12) {
      codeSize++;
    }
  }
  return output;
};
class GifParser {
  constructor(stream) {
    this._handler = {};
    this.frames = [];
    this.images = [];
    this.globalColorTableBytes = [];
    this.checkBytes = [];
    this.parseColorTableBytes = (entries) => {
      const colorTable = [];
      for (let i = 0; i < entries; i++) {
        const rgb = this._st.readBytes(3);
        colorTable.push(rgb);
      }
      return colorTable;
    };
    this.readSubBlocks = () => {
      let size, data;
      data = "";
      do {
        size = this._st.readByte();
        data += this._st.read(size);
      } while (size !== 0);
      return data;
    };
    this.parseHeader = () => {
      const hdr = {
        sig: "",
        ver: "",
        width: 0,
        height: 0,
        colorResolution: 0,
        globalColorTableSize: 0,
        gctFlag: false,
        sortedFlag: false,
        globalColorTable: [],
        backgroundColorIndex: 0,
        pixelAspectRatio: 0
        // if not 0, aspectRatio = (pixelAspectRatio + 15) / 64
      };
      hdr.sig = this._st.read(3);
      hdr.ver = this._st.read(3);
      if (hdr.sig !== "GIF") {
        throw new Error("Not a GIF file.");
      }
      hdr.width = this._st.readUnsigned();
      hdr.height = this._st.readUnsigned();
      this._currentFrameCanvas.width = hdr.width;
      this._currentFrameCanvas.height = hdr.height;
      const bits = byteToBitArr(this._st.readByte());
      hdr.gctFlag = bits.shift();
      hdr.colorResolution = bitsToNum(bits.splice(0, 3));
      hdr.sortedFlag = bits.shift();
      hdr.globalColorTableSize = bitsToNum(bits.splice(0, 3));
      hdr.backgroundColorIndex = this._st.readByte();
      hdr.pixelAspectRatio = this._st.readByte();
      if (hdr.gctFlag) {
        this.globalColorTableBytes = this.parseColorTableBytes(1 << hdr.globalColorTableSize + 1);
      }
      if (this._handler.hdr && this._handler.hdr(hdr)) {
        this.checkBytes.push(this._handler.hdr);
      }
    };
    this.parseExt = (block) => {
      const parseGCExt = (block2) => {
        this.checkBytes.push(this._st.readByte());
        const bits = byteToBitArr(this._st.readByte());
        block2.reserved = bits.splice(0, 3);
        block2.disposalMethod = bitsToNum(bits.splice(0, 3));
        block2.userInputFlag = bits.shift();
        block2.transparentColorFlag = bits.shift();
        block2.delayTime = this._st.readUnsigned();
        block2.transparentColorIndex = this._st.readByte();
        block2.terminator = this._st.readByte();
        if (this._handler.gce && this._handler.gce(block2)) {
          this.checkBytes.push(this._handler.gce);
        }
        return block2;
      };
      const parseComExt = (block2) => {
        block2.comment = this.readSubBlocks();
        if (this._handler.com && this._handler.com(block2)) {
          this.checkBytes.push(this._handler.com);
        }
      };
      const parsePTExt = (block2) => {
        this.checkBytes.push(this._st.readByte());
        block2.ptHeader = this._st.readBytes(12);
        block2.ptData = this.readSubBlocks();
        if (this._handler.pte && this._handler.pte(block2)) {
          this.checkBytes.push(this._handler.pte);
        }
      };
      const parseAppExt = (block2) => {
        const parseNetscapeExt = (block3) => {
          this.checkBytes.push(this._st.readByte());
          block3.unknown = this._st.readByte();
          block3.iterations = this._st.readUnsigned();
          block3.terminator = this._st.readByte();
          if (this._handler.app && this._handler.app.NETSCAPE && this._handler.app.NETSCAPE(block3)) {
            this.checkBytes.push(this._handler.app);
          }
        };
        const parseUnknownAppExt = (block3) => {
          block3.appData = this.readSubBlocks();
          if (this._handler.app && this._handler.app[block3.identifier] && this._handler.app[block3.identifier](block3)) {
            this.checkBytes.push(this._handler.app[block3.identifier]);
          }
        };
        this.checkBytes.push(this._st.readByte());
        block2.identifier = this._st.read(8);
        block2.authCode = this._st.read(3);
        switch (block2.identifier) {
          case "NETSCAPE":
            parseNetscapeExt(block2);
            break;
          default:
            parseUnknownAppExt(block2);
            break;
        }
      };
      const parseUnknownExt = (block2) => {
        block2.data = this.readSubBlocks();
        if (this._handler.unknown && this._handler.unknown(block2)) {
          this.checkBytes.push(this._handler.unknown);
        }
      };
      block.label = this._st.readByte();
      switch (block.label) {
        case 249:
          block.extType = "gce";
          this._gce = parseGCExt(block);
          break;
        case 254:
          block.extType = "com";
          parseComExt(block);
          break;
        case 1:
          block.extType = "pte";
          parsePTExt(block);
          break;
        case 255:
          block.extType = "app";
          parseAppExt(block);
          break;
        default:
          block.extType = "unknown";
          parseUnknownExt(block);
          break;
      }
    };
    this.parseImg = (img) => {
      const deinterlace = (pixels, width) => {
        const newPixels = new Array(pixels.length);
        const rows = pixels.length / width;
        const cpRow = (toRow, fromRow2) => {
          const fromPixels = pixels.slice(fromRow2 * width, (fromRow2 + 1) * width);
          newPixels.splice.apply(newPixels, [toRow * width, width].concat(fromPixels));
        };
        const offsets = [0, 4, 2, 1];
        const steps = [8, 8, 4, 2];
        let fromRow = 0;
        for (let pass = 0; pass < 4; pass++) {
          for (let toRow = offsets[pass]; toRow < rows; toRow += steps[pass]) {
            cpRow(toRow, fromRow);
            fromRow++;
          }
        }
        return newPixels;
      };
      img.leftPos = this._st.readUnsigned();
      img.topPos = this._st.readUnsigned();
      img.width = this._st.readUnsigned();
      img.height = this._st.readUnsigned();
      const bits = byteToBitArr(this._st.readByte());
      img.lctFlag = bits.shift();
      img.interlaced = bits.shift();
      img.sorted = bits.shift();
      img.reserved = bits.splice(0, 2);
      img.lctSize = bitsToNum(bits.splice(0, 3));
      if (img.lctFlag) {
        img.lctBytes = this.parseColorTableBytes(1 << img.lctSize + 1);
      }
      img.lzwMinCodeSize = this._st.readByte();
      const lzwData = this.readSubBlocks();
      img.pixels = lzwDecode(img.lzwMinCodeSize, lzwData);
      if (img.interlaced) {
        img.pixels = deinterlace(img.pixels, img.width);
      }
      if (this._gce?.delayTime) {
        img.delay = this._gce.delayTime * 10;
      }
      this.frames.push(img);
      this.arrayToImage(img, img.lctFlag ? img.lctBytes : this.globalColorTableBytes);
      if (this._handler.img && this._handler.img(img)) {
        this.checkBytes.push(this._handler);
      }
    };
    this.parseBlocks = () => {
      const block = {
        sentinel: this._st.readByte(),
        type: ""
      };
      const blockChar = String.fromCharCode(block.sentinel);
      switch (blockChar) {
        case "!":
          block.type = "ext";
          this.parseExt(block);
          break;
        case ",":
          block.type = "img";
          this.parseImg(block);
          break;
        case ";":
          block.type = "eof";
          if (this._handler.eof && this._handler.eof(block)) {
            this.checkBytes.push(this._handler.eof);
          }
          break;
        default:
          throw new Error("Unknown block: 0x" + block.sentinel.toString(16));
      }
      if (block.type !== "eof") {
        this.parseBlocks();
      }
    };
    this.arrayToImage = (frame, colorTable) => {
      const canvas = document.createElement("canvas");
      canvas.width = frame.width;
      canvas.height = frame.height;
      const context = canvas.getContext("2d");
      const imageData = context.getImageData(0, 0, canvas.width, canvas.height);
      let transparentColorIndex = -1;
      if (this._gce?.transparentColorFlag) {
        transparentColorIndex = this._gce.transparentColorIndex;
      }
      for (let pixel = 0; pixel < frame.pixels.length; pixel++) {
        const colorIndex = frame.pixels[pixel];
        const color = colorTable[colorIndex];
        if (colorIndex === transparentColorIndex) {
          imageData.data.set([0, 0, 0, 0], pixel * 4);
        } else {
          imageData.data.set([...color, 255], pixel * 4);
        }
      }
      context.putImageData(imageData, 0, 0);
      if (this._gce?.disposalMethod === 1 && this.images.length) {
        this._currentFrameContext.drawImage(this.images[this.images.length - 1], 0, 0);
      } else if (this._gce?.disposalMethod === 2 && this._hdr?.gctFlag) {
        const bg = colorTable[this._hdr.backgroundColorIndex];
        this._currentFrameContext.fillStyle = `rgb(${bg[0]}, ${bg[1]}, ${bg[2]})`;
        this._currentFrameContext.fillRect(0, 0, this._hdr.width, this._hdr.height);
      } else {
        this._currentFrameContext.clearRect(0, 0, this._currentFrameCanvas.width, this._currentFrameCanvas.height);
      }
      this._currentFrameContext.drawImage(canvas, frame.leftPos, frame.topPos, frame.width, frame.height);
      const img = new Image();
      img.src = this._currentFrameCanvas.toDataURL();
      this.images.push(img);
    };
    this._st = stream;
    this._handler = {};
    this._currentFrameCanvas = document.createElement("canvas");
    this._currentFrameContext = this._currentFrameCanvas.getContext("2d");
    this.parseHeader();
    this.parseBlocks();
  }
}
export {
  Gif
};
