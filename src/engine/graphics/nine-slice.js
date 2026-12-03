import { Graphic } from "./graphic.js";
import { Logger } from "../util/log.js";
import { Vector } from "../math/vector.js";
var NineSliceStretch = /* @__PURE__ */ ((NineSliceStretch2) => {
  NineSliceStretch2["Stretch"] = "stretch";
  NineSliceStretch2["Tile"] = "tile";
  NineSliceStretch2["TileFit"] = "tile-fit";
  return NineSliceStretch2;
})(NineSliceStretch || {});
class NineSlice extends Graphic {
  constructor(config) {
    super(config);
    this._logger = Logger.getInstance();
    this._config = config;
    this._imgSource = config.source;
    this._canvasA = document.createElement("canvas");
    this._canvasB = document.createElement("canvas");
    this._canvasC = document.createElement("canvas");
    this._canvasD = document.createElement("canvas");
    this._canvasE = document.createElement("canvas");
    this._canvasF = document.createElement("canvas");
    this._canvasG = document.createElement("canvas");
    this._canvasH = document.createElement("canvas");
    this._canvasI = document.createElement("canvas");
    this._initialize();
    this._imgSource.ready.then(() => {
      this._initialize();
    });
  }
  /**
   * Sets the target width of the 9 slice (pixels), and recalculates the 9 slice if desired (auto)
   * @param newWidth
   * @param auto
   */
  setTargetWidth(newWidth, auto = false) {
    this._config.width = newWidth;
    if (auto) {
      this._initialize();
    }
  }
  /**
   * Sets the target height of the 9 slice (pixels), and recalculates the 9 slice if desired (auto)
   * @param newHeight
   * @param auto
   */
  setTargetHeight(newHeight, auto = false) {
    this._config.height = newHeight;
    if (auto) {
      this._initialize();
    }
  }
  /**
   *  Sets the 9 slice margins (pixels), and recalculates the 9 slice if desired (auto)
   */
  setMargins(left, top, right, bottom, auto = false) {
    this._config.sourceConfig.leftMargin = left;
    this._config.sourceConfig.topMargin = top;
    this._config.sourceConfig.rightMargin = right;
    this._config.sourceConfig.bottomMargin = bottom;
    if (auto) {
      this._initialize();
    }
  }
  /**
   *  Sets the stretching strategy for the 9 slice, and recalculates the 9 slice if desired (auto)
   *
   */
  setStretch(type, stretch, auto = false) {
    if (type === "horizontal") {
      this._config.destinationConfig.horizontalStretch = stretch;
    } else if (type === "vertical") {
      this._config.destinationConfig.verticalStretch = stretch;
    } else {
      this._config.destinationConfig.horizontalStretch = stretch;
      this._config.destinationConfig.verticalStretch = stretch;
    }
    if (auto) {
      this._initialize();
    }
  }
  /**
   *  Returns the config of the 9 slice
   */
  getConfig() {
    return this._config;
  }
  /**
   * Draws 1 of the 9 tiles based on parameters passed in
   * context is the ExcaliburGraphicsContext from the _drawImage function
   * destinationSize is the size of the destination image as a vector (width,height)
   * targetCanvas is the canvas to draw to
   * horizontalStretch and verticalStretch are the horizontal and vertical stretching strategies
   * marginW and marginH are optional margins for the 9 slice for positioning
   * @param context
   * @param targetCanvas
   * @param destinationSize
   * @param horizontalStretch
   * @param verticalStretch
   * @param marginWidth
   * @param marginHeight
   */
  _drawTile(context, targetCanvas, destinationSize, horizontalStretch, verticalStretch, marginWidth, marginHeight) {
    const tempMarginW = marginWidth || 0;
    const tempMarginH = marginHeight || 0;
    const numTilesX = this._getNumberOfTiles(targetCanvas.width, destinationSize.x, horizontalStretch);
    const numTilesY = this._getNumberOfTiles(targetCanvas.height, destinationSize.y, verticalStretch);
    for (let i = 0; i < numTilesX; i++) {
      for (let j = 0; j < numTilesY; j++) {
        const tempX = this._calculateParams(i, numTilesX, targetCanvas.width, destinationSize.x, horizontalStretch);
        const tempY = this._calculateParams(j, numTilesY, targetCanvas.height, destinationSize.y, verticalStretch);
        const srcW = horizontalStretch === "tile" /* Tile */ ? tempX.tempSize : targetCanvas.width;
        const srcH = verticalStretch === "tile" /* Tile */ ? tempY.tempSize : targetCanvas.height;
        context.drawImage(
          targetCanvas,
          0,
          0,
          srcW,
          srcH,
          tempMarginW + tempX.tempPosition,
          tempMarginH + tempY.tempPosition,
          tempX.tempSize,
          tempY.tempSize
        );
      }
    }
  }
  /**
   *  Draws the 9 slices to the canvas
   */
  _drawImage(ex, x, y) {
    if (this._imgSource.isLoaded) {
      this._drawTile(
        ex,
        this._canvasA,
        new Vector(this._config.sourceConfig.leftMargin, this._config.sourceConfig.topMargin),
        this._config.destinationConfig.horizontalStretch,
        this._config.destinationConfig.verticalStretch
      );
      this._drawTile(
        ex,
        this._canvasB,
        new Vector(
          this._config.width - this._config.sourceConfig.leftMargin - this._config.sourceConfig.rightMargin,
          this._config.sourceConfig.topMargin
        ),
        this._config.destinationConfig.horizontalStretch,
        this._config.destinationConfig.verticalStretch,
        this._config.sourceConfig.leftMargin,
        0
      );
      this._drawTile(
        ex,
        this._canvasC,
        new Vector(this._config.sourceConfig.rightMargin, this._config.sourceConfig.topMargin),
        this._config.destinationConfig.horizontalStretch,
        this._config.destinationConfig.verticalStretch,
        this._config.width - this._config.sourceConfig.rightMargin,
        0
      );
      this._drawTile(
        ex,
        this._canvasD,
        new Vector(
          this._config.sourceConfig.leftMargin,
          this._config.height - this._config.sourceConfig.bottomMargin - this._config.sourceConfig.topMargin
        ),
        this._config.destinationConfig.horizontalStretch,
        this._config.destinationConfig.verticalStretch,
        0,
        this._config.sourceConfig.topMargin
      );
      if (this._config.destinationConfig.drawCenter) {
        this._drawTile(
          ex,
          this._canvasE,
          new Vector(
            this._config.width - this._config.sourceConfig.leftMargin - this._config.sourceConfig.rightMargin,
            this._config.height - this._config.sourceConfig.bottomMargin - this._config.sourceConfig.topMargin
          ),
          this._config.destinationConfig.horizontalStretch,
          this._config.destinationConfig.verticalStretch,
          this._config.sourceConfig.leftMargin,
          this._config.sourceConfig.topMargin
        );
      }
      this._drawTile(
        ex,
        this._canvasF,
        new Vector(
          this._config.sourceConfig.rightMargin,
          this._config.height - this._config.sourceConfig.bottomMargin - this._config.sourceConfig.topMargin
        ),
        this._config.destinationConfig.horizontalStretch,
        this._config.destinationConfig.verticalStretch,
        this._config.width - this._config.sourceConfig.rightMargin,
        this._config.sourceConfig.topMargin
      );
      this._drawTile(
        ex,
        this._canvasG,
        new Vector(this._config.sourceConfig.leftMargin, this._config.sourceConfig.bottomMargin),
        this._config.destinationConfig.horizontalStretch,
        this._config.destinationConfig.verticalStretch,
        0,
        this._config.height - this._config.sourceConfig.bottomMargin
      );
      this._drawTile(
        ex,
        this._canvasH,
        new Vector(
          this._config.width - this._config.sourceConfig.leftMargin - this._config.sourceConfig.rightMargin,
          this._config.sourceConfig.bottomMargin
        ),
        this._config.destinationConfig.horizontalStretch,
        this._config.destinationConfig.verticalStretch,
        this._config.sourceConfig.leftMargin,
        this._config.height - this._config.sourceConfig.bottomMargin
      );
      this._drawTile(
        ex,
        this._canvasI,
        new Vector(this._config.sourceConfig.rightMargin, this._config.sourceConfig.bottomMargin),
        this._config.destinationConfig.horizontalStretch,
        this._config.destinationConfig.verticalStretch,
        this._config.width - this._config.sourceConfig.rightMargin,
        this._config.height - this._config.sourceConfig.bottomMargin
      );
    } else {
      this._logger.warnOnce(
        `NineSlice ImageSource ${this._imgSource.path} is not yet loaded and won't be drawn. Please call .load() or include in a Loader.

Read https://excaliburjs.com/docs/imagesource for more information.`
      );
    }
  }
  /**
   * Slices the source sprite into the 9 slice canvases internally
   */
  _initialize() {
    this._sourceSprite = this._imgSource.image;
    this._canvasA.width = this._config.sourceConfig.leftMargin;
    this._canvasA.height = this._config.sourceConfig.topMargin;
    const aCtx = this._canvasA.getContext("2d");
    aCtx?.drawImage(this._sourceSprite, 0, 0, this._canvasA.width, this._canvasA.height, 0, 0, this._canvasA.width, this._canvasA.height);
    this._canvasB.width = this._config.sourceConfig.width - this._config.sourceConfig.leftMargin - this._config.sourceConfig.rightMargin;
    this._canvasB.height = this._config.sourceConfig.topMargin;
    const bCtx = this._canvasB.getContext("2d");
    bCtx?.drawImage(
      this._sourceSprite,
      this._config.sourceConfig.leftMargin,
      0,
      this._canvasB.width,
      this._canvasB.height,
      0,
      0,
      this._canvasB.width,
      this._canvasB.height
    );
    this._canvasC.width = this._config.sourceConfig.rightMargin;
    this._canvasC.height = this._config.sourceConfig.topMargin;
    const cCtx = this._canvasC.getContext("2d");
    cCtx?.drawImage(
      this._sourceSprite,
      this._sourceSprite.width - this._config.sourceConfig.rightMargin,
      0,
      this._canvasC.width,
      this._canvasC.height,
      0,
      0,
      this._canvasC.width,
      this._canvasC.height
    );
    this._canvasD.width = this._config.sourceConfig.leftMargin;
    this._canvasD.height = this._config.sourceConfig.height - this._config.sourceConfig.topMargin - this._config.sourceConfig.bottomMargin;
    const dCtx = this._canvasD.getContext("2d");
    dCtx?.drawImage(
      this._sourceSprite,
      0,
      this._config.sourceConfig.topMargin,
      this._canvasD.width,
      this._canvasD.height,
      0,
      0,
      this._canvasD.width,
      this._canvasD.height
    );
    this._canvasE.width = this._config.sourceConfig.width - this._config.sourceConfig.leftMargin - this._config.sourceConfig.rightMargin;
    this._canvasE.height = this._config.sourceConfig.height - this._config.sourceConfig.topMargin - this._config.sourceConfig.bottomMargin;
    const eCtx = this._canvasE.getContext("2d");
    eCtx?.drawImage(
      this._sourceSprite,
      this._config.sourceConfig.leftMargin,
      this._config.sourceConfig.topMargin,
      this._canvasE.width,
      this._canvasE.height,
      0,
      0,
      this._canvasE.width,
      this._canvasE.height
    );
    this._canvasF.width = this._config.sourceConfig.rightMargin;
    this._canvasF.height = this._config.sourceConfig.height - this._config.sourceConfig.topMargin - this._config.sourceConfig.bottomMargin;
    const fCtx = this._canvasF.getContext("2d");
    fCtx?.drawImage(
      this._sourceSprite,
      this._config.sourceConfig.width - this._config.sourceConfig.rightMargin,
      this._config.sourceConfig.topMargin,
      this._canvasF.width,
      this._canvasF.height,
      0,
      0,
      this._canvasF.width,
      this._canvasF.height
    );
    this._canvasG.width = this._config.sourceConfig.leftMargin;
    this._canvasG.height = this._config.sourceConfig.bottomMargin;
    const gCtx = this._canvasG.getContext("2d");
    gCtx?.drawImage(
      this._sourceSprite,
      0,
      this._config.sourceConfig.height - this._config.sourceConfig.bottomMargin,
      this._canvasG.width,
      this._canvasG.height,
      0,
      0,
      this._canvasG.width,
      this._canvasG.height
    );
    this._canvasH.width = this._config.sourceConfig.width - this._config.sourceConfig.leftMargin - this._config.sourceConfig.rightMargin;
    this._canvasH.height = this._config.sourceConfig.bottomMargin;
    const hCtx = this._canvasH.getContext("2d");
    hCtx?.drawImage(
      this._sourceSprite,
      this._config.sourceConfig.leftMargin,
      this._config.sourceConfig.height - this._config.sourceConfig.bottomMargin,
      this._canvasH.width,
      this._canvasH.height,
      0,
      0,
      this._canvasH.width,
      this._canvasH.height
    );
    this._canvasI.width = this._config.sourceConfig.rightMargin;
    this._canvasI.height = this._config.sourceConfig.bottomMargin;
    const iCtx = this._canvasI.getContext("2d");
    iCtx?.drawImage(
      this._sourceSprite,
      this._sourceSprite.width - this._config.sourceConfig.rightMargin,
      this._config.sourceConfig.height - this._config.sourceConfig.bottomMargin,
      this._canvasI.width,
      this._canvasI.height,
      0,
      0,
      this._canvasI.width,
      this._canvasI.height
    );
  }
  /**
   * Clones the 9 slice
   */
  clone() {
    return new NineSlice({
      ...this._config,
      sourceConfig: { ...this._config.sourceConfig },
      destinationConfig: { ...this._config.destinationConfig }
    });
  }
  /**
   * Returns the number of tiles
   */
  _getNumberOfTiles(tileSize, destinationSize, strategy) {
    switch (strategy) {
      case "stretch" /* Stretch */:
        return 1;
      case "tile" /* Tile */:
        return Math.ceil(destinationSize / tileSize);
      case "tile-fit" /* TileFit */:
        return Math.ceil(destinationSize / tileSize);
    }
  }
  /**
   * Returns the position and size of the tile
   */
  _calculateParams(tileNum, numTiles, tileSize, destinationSize, strategy) {
    switch (strategy) {
      case "stretch" /* Stretch */:
        return {
          tempPosition: 0,
          tempSize: destinationSize
        };
      case "tile" /* Tile */:
        if (tileNum === numTiles - 1) {
          return {
            tempPosition: tileNum * tileSize,
            tempSize: tileSize - (numTiles * tileSize - destinationSize)
          };
        } else {
          return {
            tempPosition: tileNum * tileSize,
            tempSize: tileSize
          };
        }
      case "tile-fit" /* TileFit */:
        const reducedTileSize = destinationSize / numTiles;
        const position = tileNum * reducedTileSize;
        return {
          tempPosition: position,
          tempSize: reducedTileSize
        };
    }
  }
}
export {
  NineSlice,
  NineSliceStretch
};
