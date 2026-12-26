// Colour on the page always stands for something. These are the scales.
const mix = (a, b, t) => '#' + [1, 3, 5].map(i => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t).toString(16).padStart(2, '0')).join('');
const along = (stops, v) => { let i = 0; while (i < stops.length - 2 && v > stops[i + 1][0]) i++; const [[a, p], [b, q]] = [stops[i], stops[i + 1]]; return mix(p, q, Math.max(0, Math.min(1, (v - a) / (b - a)))); };

// Direction of polarised light: one turn of the wheel for every 180 degrees, from north through east
const turns = ["#c1a703", "#adae0c", "#93b415", "#68ba0e", "#25bb46", "#0db471", "#12ab86", "#0ca291", "#0d9998", "#11919e", "#0489a4", "#0182ac", "#0f7ab7", "#096fd0", "#3861e1", "#5a58df", "#734fd9", "#8949d0", "#9e44c5", "#b141b6", "#c440a6", "#d44094", "#e34480", "#ef4b69", "#f8554f", "#fc612c", "#f67506", "#e98707", "#dd9510", "#cf9f18"];
const glow = ["#d8bc09", "#c3c312", "#a6ca1b", "#7ccf35", "#44d15b", "#18cb81", "#1dc199", "#19b8a6", "#1bafae", "#08a7b6", "#159fbc", "#1397c5", "#0d8ed5", "#0882f2", "#4976f8", "#6b6df5", "#8564ef", "#9d5ee6", "#b259da", "#c757cc", "#da56bb", "#ec57a8", "#fb5a93", "#fd6c81", "#ff7b71", "#fe8965", "#fe9454", "#fd9e3b", "#f7a817", "#e8b31e"]; // the same wheel, brighter, for a dark ground
export const angle = (a, dark) => { const turns_ = dark ? glow : turns; const v = ((a % 180) + 180) % 180 / 6, i = Math.floor(v); return mix(turns_[i % 30], turns_[(i + 1) % 30], v - i); };

// Wavelength in nanometres. Hydrogen-alpha, 656.28, is the red of the whole page; beyond 700 the eye sees next to nothing
export const light = [[440, '#4a35c8'], [455, '#2f4fe3'], [472, '#1c80f2'], [486, '#0fa8e6'], [497, '#0bb8a6'], [512, '#1fb254'], [530, '#55ba1c'], [550, '#97c30d'], [568, '#d6c80a'], [580, '#f5c000'], [590, '#f9a500'], [602, '#f88200'], [616, '#f25b0e'], [634, '#e42d17'], [656, '#d4001a'], [680, '#ae0017'], [700, '#8a0013'], [730, '#5f0510'], [760, '#460f17'], [800, '#352027'], [880, '#2c2c33']];
export const wavelength = nm => along(light, nm);

// Temperature of a star in kelvin, stronger than the eye would see it: orange, gold, white, blue. Deep shades for white paper, bright ones for a dark sky
const kelvin = [3700, 4100, 4500, 5000, 5500, 6000, 6400, 6800, 7100, 7500, 8000, 8600, 9300, 10300], deep = ["#dc4400", "#cd5710", "#c46006", "#b96a04", "#ad7200", "#a4780d", "#9b7c31", "#8d7f5c", "#4b7c92", "#227ea8", "#0c7cb8", "#0d78c6", "#2273d4", "#356cdf"], bright = ["#fea387", "#fea47c", "#fea56d", "#fea754", "#f6ad3c", "#e8b551", "#d9ba75", "#c5bda8", "#95c6dc", "#79c9f4", "#7bc7fd", "#89c3fd", "#92c1ff", "#9bbeff"];
export const star = (T, dark) => along(kelvin.map((k, i) => [k, (dark ? bright : deep)[i]]), T);

// Speed of gas along the line of sight in km/s: blue comes towards us, red moves away
export const speed = v => along([[-400, '#1f4fd8'], [-140, '#4f8df5'], [-25, '#dfe6f5'], [25, '#f7e2dc'], [140, '#f2684a'], [400, '#d4001a']], v);
