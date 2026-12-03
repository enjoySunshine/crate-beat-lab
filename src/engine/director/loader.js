import { Color } from "../color.js";
import * as DrawUtil from "../util/draw-util.js";
import logoImg from "../_asset_stub.js";
import loaderCss from "../_asset_stub.js";
import { delay } from "../util/util.js";
import { EventEmitter } from "../event-emitter.js";
import { DefaultLoader } from "./default-loader.js";
import { Logger } from "../util/log.js";
import { Future } from "../util/future.js";
class Loader extends DefaultLoader {
  constructor(loadablesOrOptions) {
    const options = Array.isArray(loadablesOrOptions) ? {
      loadables: loadablesOrOptions
    } : loadablesOrOptions;
    super(options);
    this._logger = Logger.getInstance();
    this._originalOptions = { loadables: [] };
    this.events = new EventEmitter();
    this._playButtonShown = false;
    // logo drawing stuff
    // base64 string encoding of the excalibur logo (logo-white.png)
    this.logo = logoImg;
    this.logoWidth = 468;
    this.logoHeight = 118;
    /**
     * Gets or sets the color of the loading bar, default is {@apilink Color.White}
     */
    this.loadingBarColor = Color.White;
    /**
     * Gets or sets the background color of the loader as a hex string
     */
    this.backgroundColor = "#176BAA";
    this._imageLoaded = new Future();
    this.suppressPlayButton = false;
    /** Loads the css from Loader.css */
    this._playButtonStyles = loaderCss;
    /**
     * Get/set play button text
     */
    this.playButtonText = "Play game";
    /**
     * Return a html button element for excalibur to use as a play button
     */
    this.startButtonFactory = () => {
      let buttonElement = document.getElementById("excalibur-play");
      if (!buttonElement) {
        buttonElement = document.createElement("button");
      }
      buttonElement.id = "excalibur-play";
      buttonElement.style.display = "none";
      if (buttonElement) {
        let [span, text] = buttonElement.getElementsByTagName("span");
        if (!span) {
          span ??= document.createElement("span");
          buttonElement.appendChild(span);
        }
        span.id = "excalibur-play-icon";
        if (!text) {
          text ??= document.createElement("span");
          buttonElement.appendChild(text);
        }
        text.id = "excalibur-play-text";
        text.textContent = this.playButtonText;
      }
      return buttonElement;
    };
    this.data = [];
    this._originalOptions = { ...Loader._DEFAULT_LOADER_OPTIONS, ...options };
  }
  static {
    this._DEFAULT_LOADER_OPTIONS = {
      loadables: [],
      fullscreenAfterLoad: false,
      fullscreenContainer: void 0
    };
  }
  get _image() {
    if (!this._imageElement) {
      this._imageElement = new Image();
      this._imageElement.onload = () => this._imageLoaded.resolve();
      this._imageElement.src = this.logo;
    }
    return this._imageElement;
  }
  get playButtonRootElement() {
    return this._playButtonRootElement;
  }
  get playButtonElement() {
    return this._playButtonElement;
  }
  get _playButton() {
    const existingRoot = document.getElementById("excalibur-play-root");
    if (existingRoot) {
      this._playButtonRootElement = existingRoot;
    }
    if (!this._playButtonRootElement) {
      this._playButtonRootElement = document.createElement("div");
      this._playButtonRootElement.id = "excalibur-play-root";
      this._playButtonRootElement.style.position = "absolute";
      document.body.appendChild(this._playButtonRootElement);
    }
    if (!this._styleBlock) {
      this._styleBlock = document.createElement("style");
      this._styleBlock.textContent = this._playButtonStyles;
      document.head.appendChild(this._styleBlock);
    }
    if (!this._playButtonElement) {
      this._playButtonElement = this.startButtonFactory();
      this._playButtonRootElement.appendChild(this._playButtonElement);
    }
    return this._playButtonElement;
  }
  onInitialize(engine) {
    this.engine = engine;
    this.screen = engine.screen;
    this.canvas.width = this.engine.canvas.width;
    this.canvas.height = this.engine.canvas.height;
    this.screen.events.on("resize", () => {
      this.canvas.width = this.engine.canvas.width;
      this.canvas.height = this.engine.canvas.height;
    });
  }
  /**
   * Shows the play button and returns a promise that resolves when clicked
   */
  async showPlayButton() {
    if (this.suppressPlayButton) {
      this.hidePlayButton();
      await delay(500, this.engine?.clock);
    } else {
      const resizeHandler = () => {
        try {
          this._positionPlayButton();
        } catch {
        }
      };
      if (this.engine?.browser) {
        this.engine.browser.window.on("resize", resizeHandler);
      }
      this._playButtonShown = true;
      this._playButton.style.display = "flex";
      document.body.addEventListener("keyup", (evt) => {
        if (evt.key === "Enter") {
          this._playButton.click();
        }
      });
      this._positionPlayButton();
      const playButtonClicked = new Promise((resolve) => {
        const startButtonHandler = (e) => {
          e.stopPropagation();
          this.hidePlayButton();
          if (this.engine?.browser) {
            this.engine.browser.window.off("resize", resizeHandler);
          }
          if (this._originalOptions.fullscreenAfterLoad) {
            try {
              this._logger.info("requesting fullscreen");
              if (this._originalOptions.fullscreenContainer instanceof HTMLElement) {
                this._originalOptions.fullscreenContainer.requestFullscreen();
              } else {
                this.engine.screen.enterFullscreen(this._originalOptions.fullscreenContainer);
              }
            } catch (error) {
              this._logger.error("could not go fullscreen", error);
            }
          }
          resolve();
        };
        this._playButton.addEventListener("click", startButtonHandler);
        this._playButton.addEventListener("touchend", startButtonHandler);
        this._playButton.addEventListener("pointerup", startButtonHandler);
        if (this.engine) {
          this.engine.input.gamepads.once("button", () => startButtonHandler(new Event("button")));
        }
      });
      return await playButtonClicked;
    }
  }
  hidePlayButton() {
    this._playButtonShown = false;
    this._playButton.style.display = "none";
  }
  /**
   * Clean up generated elements for the loader
   */
  dispose() {
    if (this._playButtonRootElement.parentElement) {
      this._playButtonRootElement.removeChild(this._playButtonElement);
      document.body.removeChild(this._playButtonRootElement);
      document.head.removeChild(this._styleBlock);
      this._playButtonRootElement = null;
      this._playButtonElement = null;
      this._styleBlock = null;
    }
  }
  async onUserAction() {
    await delay(200, this.engine?.clock);
    this.canvas.flagDirty();
    await this.showPlayButton();
  }
  async onBeforeLoad() {
    this.screen.pushResolutionAndViewport();
    this.screen.resolution = { width: this.screen.resolution.width, height: this.screen.resolution.height };
    this.screen.applyResolutionAndViewport();
    const image = this._image;
    await this._imageLoaded.promise;
    await image?.decode();
  }
  // eslint-disable-next-line require-await
  async onAfterLoad() {
    this.screen.popResolutionAndViewport();
    this.screen.applyResolutionAndViewport();
    this.dispose();
  }
  _positionPlayButton() {
    if (this.engine) {
      const { x: left, y: top, width: screenWidth, height: screenHeight } = this.engine.canvas.getBoundingClientRect();
      if (this._playButtonRootElement && this._playButtonElement) {
        const text = this._playButtonElement.querySelector("#excalibur-play-text");
        if (screenWidth < 450) {
          text.style.display = "none";
        } else {
          text.style.display = "inline-block";
        }
        const buttonWidth = this._playButton.clientWidth;
        const buttonHeight = this._playButton.clientHeight;
        if (this.playButtonPosition) {
          this._playButtonRootElement.style.left = `${this.playButtonPosition.x}px`;
          this._playButtonRootElement.style.top = `${this.playButtonPosition.y}px`;
        } else {
          this._playButtonRootElement.style.left = `${left + screenWidth / 2 - buttonWidth / 2}px`;
          this._playButtonRootElement.style.top = `${top + screenHeight / 2 - buttonHeight / 2 + 100}px`;
        }
        if (screenWidth < 450) {
          this._playButtonRootElement.style.left = `${left + screenWidth / 2 - buttonWidth / 2}px`;
          this._playButtonRootElement.style.top = `${top + screenHeight / 2 - buttonHeight / 2 + 25}px`;
        }
      }
    }
  }
  /**
   * Loader draw function. Draws the default Excalibur loading screen.
   * Override `logo`, `logoWidth`, `logoHeight` and `backgroundColor` properties
   * to customize the drawing, or just override entire method.
   */
  onDraw(ctx) {
    const canvasHeight = this.engine.canvasHeight / this.engine.pixelRatio;
    const canvasWidth = this.engine.canvasWidth / this.engine.pixelRatio;
    ctx.fillStyle = this.backgroundColor;
    ctx.fillRect(0, 0, canvasWidth, canvasHeight);
    let logoY = canvasHeight / 2;
    const width = Math.min(this.logoWidth, canvasWidth * 0.75);
    let logoX = canvasWidth / 2 - width / 2;
    if (this.logoPosition) {
      logoX = this.logoPosition.x;
      logoY = this.logoPosition.y;
    }
    const imageHeight = Math.floor(width * (this.logoHeight / this.logoWidth));
    const oldAntialias = this.engine.screen.antialiasing;
    this.engine.screen.antialiasing = true;
    if (!this.logoPosition) {
      ctx.drawImage(this._image, 0, 0, this.logoWidth, this.logoHeight, logoX, logoY - imageHeight - 20, width, imageHeight);
    } else {
      ctx.drawImage(this._image, 0, 0, this.logoWidth, this.logoHeight, logoX, logoY, width, imageHeight);
    }
    if (!this.suppressPlayButton && this._playButtonShown) {
      this.engine.screen.antialiasing = oldAntialias;
      return;
    }
    let loadingX = logoX;
    let loadingY = logoY;
    if (this.loadingBarPosition) {
      loadingX = this.loadingBarPosition.x;
      loadingY = this.loadingBarPosition.y;
    }
    ctx.lineWidth = 2;
    DrawUtil.roundRect(ctx, loadingX, loadingY, width, 20, 10, this.loadingBarColor);
    const progress = width * this.progress;
    const margin = 5;
    const progressWidth = progress - margin * 2;
    const height = 20 - margin * 2;
    DrawUtil.roundRect(
      ctx,
      loadingX + margin,
      loadingY + margin,
      progressWidth > 10 ? progressWidth : 10,
      height,
      5,
      null,
      this.loadingBarColor
    );
    this.engine.screen.antialiasing = oldAntialias;
  }
}
export {
  Loader
};
