function hashString(str) {
  let hval = 2166136261;
  for (let i = 0; i < str.length; ++i) {
    hval ^= str.charCodeAt(i);
    hval += (hval << 1) + (hval << 4) + (hval << 7) + (hval << 8) + (hval << 24);
  }
  return hval >>> 0;
}
function combineHashes(...hashes) {
  let combined = 0;
  for (const hash of hashes) {
    combined = (combined << 5) + combined ^ hash;
  }
  return combined | 0;
}
export {
  combineHashes,
  hashString
};
