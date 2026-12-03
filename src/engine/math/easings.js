import { clamp } from "./util.js";
function linear(currentTime) {
  return currentTime;
}
function smoothstep(currentTime, edge0, edge1) {
  currentTime = clamp((currentTime - edge0) / (edge1 - edge0), 0, 1);
  return currentTime * currentTime * (3 - 2 * currentTime);
}
function smootherstep(currentTime, edge0, edge1) {
  currentTime = clamp((currentTime - edge0) / (edge1 - edge0), 0, 1);
  return currentTime * currentTime * currentTime * (currentTime * (6 * currentTime - 15) + 10);
}
function easeInSine(currentTime) {
  return -1 * Math.cos(currentTime * (Math.PI / 2)) + 1;
}
function easeOutSine(currentTime) {
  return Math.sin(currentTime * (Math.PI / 2));
}
function easeInOutSine(currentTime) {
  return -0.5 * (Math.cos(Math.PI * currentTime) - 1);
}
function easeInQuad(currentTime) {
  return currentTime * currentTime;
}
function easeOutQuad(currentTime) {
  return currentTime * (2 - currentTime);
}
function easeInOutQuad(currentTime) {
  return currentTime < 0.5 ? 2 * currentTime * currentTime : -1 + (4 - 2 * currentTime) * currentTime;
}
function easeInCubic(currentTime) {
  return currentTime * currentTime * currentTime;
}
function easeOutCubic(currentTime) {
  const t1 = currentTime - 1;
  return t1 * t1 * t1 + 1;
}
function easeInOutCubic(currentTime) {
  return currentTime < 0.5 ? 4 * currentTime * currentTime * currentTime : (currentTime - 1) * (2 * currentTime - 2) * (2 * currentTime - 2) + 1;
}
function easeInQuart(currentTime) {
  return currentTime * currentTime * currentTime * currentTime;
}
function easeOutQuart(currentTime) {
  const t1 = currentTime - 1;
  return 1 - t1 * t1 * t1 * t1;
}
function easeInOutQuart(currentTime) {
  const t1 = currentTime - 1;
  return currentTime < 0.5 ? 8 * currentTime * currentTime * currentTime * currentTime : 1 - 8 * t1 * t1 * t1 * t1;
}
function easeInQuint(currentTime) {
  return currentTime * currentTime * currentTime * currentTime * currentTime;
}
function easeOutQuint(currentTime) {
  const t1 = currentTime - 1;
  return 1 + t1 * t1 * t1 * t1 * t1;
}
function easeInOutQuint(currentTime) {
  const t1 = currentTime - 1;
  return currentTime < 0.5 ? 16 * currentTime * currentTime * currentTime * currentTime * currentTime : 1 + 16 * t1 * t1 * t1 * t1 * t1;
}
function easeInExpo(currentTime) {
  if (currentTime === 0) {
    return 0;
  }
  return Math.pow(2, 10 * (currentTime - 1));
}
function easeOutExpo(currentTime) {
  if (currentTime === 1) {
    return 1;
  }
  return -Math.pow(2, -10 * currentTime) + 1;
}
function easeInOutExpo(currentTime) {
  if (currentTime === 0 || currentTime === 1) {
    return currentTime;
  }
  const scaledTime = currentTime * 2;
  const scaledTime1 = scaledTime - 1;
  if (scaledTime < 1) {
    return 0.5 * Math.pow(2, 10 * scaledTime1);
  }
  return 0.5 * (-Math.pow(2, -10 * scaledTime1) + 2);
}
function easeInCirc(currentTime) {
  const scaledTime = currentTime / 1;
  return -1 * (Math.sqrt(1 - scaledTime * currentTime) - 1);
}
function easeOutCirc(currentTime) {
  const t1 = currentTime - 1;
  return Math.sqrt(1 - t1 * t1);
}
function easeInOutCirc(currentTime) {
  const scaledTime = currentTime * 2;
  const scaledTime1 = scaledTime - 2;
  if (scaledTime < 1) {
    return -0.5 * (Math.sqrt(1 - scaledTime * scaledTime) - 1);
  }
  return 0.5 * (Math.sqrt(1 - scaledTime1 * scaledTime1) + 1);
}
function easeInBack(currentTime, magnitude = 1.70158) {
  return currentTime * currentTime * ((magnitude + 1) * currentTime - magnitude);
}
function easeOutBack(currentTime, magnitude = 1.70158) {
  const scaledTime = currentTime / 1 - 1;
  return scaledTime * scaledTime * ((magnitude + 1) * scaledTime + magnitude) + 1;
}
function easeInOutBack(currentTime, magnitude = 1.70158) {
  const scaledTime = currentTime * 2;
  const scaledTime2 = scaledTime - 2;
  const s = magnitude * 1.525;
  if (scaledTime < 1) {
    return 0.5 * scaledTime * scaledTime * ((s + 1) * scaledTime - s);
  }
  return 0.5 * (scaledTime2 * scaledTime2 * ((s + 1) * scaledTime2 + s) + 2);
}
function easeInElastic(currentTime, magnitude = 0.7) {
  if (currentTime === 0 || currentTime === 1) {
    return currentTime;
  }
  const scaledTime = currentTime / 1;
  const scaledTime1 = scaledTime - 1;
  const p = 1 - magnitude;
  const s = p / (2 * Math.PI) * Math.asin(1);
  return -(Math.pow(2, 10 * scaledTime1) * Math.sin((scaledTime1 - s) * (2 * Math.PI) / p));
}
function easeOutElastic(currentTime, magnitude = 0.7) {
  if (currentTime === 0 || currentTime === 1) {
    return currentTime;
  }
  const p = 1 - magnitude;
  const scaledTime = currentTime * 2;
  const s = p / (2 * Math.PI) * Math.asin(1);
  return Math.pow(2, -10 * scaledTime) * Math.sin((scaledTime - s) * (2 * Math.PI) / p) + 1;
}
function easeInOutElastic(currentTime, magnitude = 0.65) {
  if (currentTime === 0 || currentTime === 1) {
    return currentTime;
  }
  const p = 1 - magnitude;
  const scaledTime = currentTime * 2;
  const scaledTime1 = scaledTime - 1;
  const s = p / (2 * Math.PI) * Math.asin(1);
  if (scaledTime < 1) {
    return -0.5 * (Math.pow(2, 10 * scaledTime1) * Math.sin((scaledTime1 - s) * (2 * Math.PI) / p));
  }
  return Math.pow(2, -10 * scaledTime1) * Math.sin((scaledTime1 - s) * (2 * Math.PI) / p) * 0.5 + 1;
}
function easeOutBounce(currentTime) {
  const scaledTime = currentTime / 1;
  if (scaledTime < 1 / 2.75) {
    return 7.5625 * scaledTime * scaledTime;
  } else if (scaledTime < 2 / 2.75) {
    const scaledTime2 = scaledTime - 1.5 / 2.75;
    return 7.5625 * scaledTime2 * scaledTime2 + 0.75;
  } else if (scaledTime < 2.5 / 2.75) {
    const scaledTime2 = scaledTime - 2.25 / 2.75;
    return 7.5625 * scaledTime2 * scaledTime2 + 0.9375;
  } else {
    const scaledTime2 = scaledTime - 2.625 / 2.75;
    return 7.5625 * scaledTime2 * scaledTime2 + 0.984375;
  }
}
function easeInBounce(currentTime) {
  return 1 - easeOutBounce(1 - currentTime);
}
function easeInOutBounce(currentTime) {
  if (currentTime < 0.5) {
    return easeInBounce(currentTime * 2) * 0.5;
  }
  return easeOutBounce(currentTime * 2 - 1) * 0.5 + 0.5;
}
export {
  easeInBack,
  easeInBounce,
  easeInCirc,
  easeInCubic,
  easeInElastic,
  easeInExpo,
  easeInOutBack,
  easeInOutBounce,
  easeInOutCirc,
  easeInOutCubic,
  easeInOutElastic,
  easeInOutExpo,
  easeInOutQuad,
  easeInOutQuart,
  easeInOutQuint,
  easeInOutSine,
  easeInQuad,
  easeInQuart,
  easeInQuint,
  easeInSine,
  easeOutBack,
  easeOutBounce,
  easeOutCirc,
  easeOutCubic,
  easeOutElastic,
  easeOutExpo,
  easeOutQuad,
  easeOutQuart,
  easeOutQuint,
  easeOutSine,
  linear,
  smootherstep,
  smoothstep
};
