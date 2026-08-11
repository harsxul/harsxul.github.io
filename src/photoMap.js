/*
  Generated. Each photograph reduced to eight numbers measured off its pixels
  (brightness, contrast, colour strength, warmth, edge detail, and how much of
  the frame reads as sky, foliage or skin), standardised, then projected to
  three dimensions by PCA. x, y, z below are those three components.

  The layout in the gallery is therefore not designed. It is measured.

  cell = position in public/photo-atlas.jpg, 5 columns of 256px.
*/

export const atlasCols = 5;
export const atlasRows = 5;

export const axisMeaning = [
  {
    "axis": "x",
    "feature": "contrast",
    "r": 0.78,
    "var": 0.326
  },
  {
    "axis": "y",
    "feature": "detail",
    "r": 0.85,
    "var": 0.241
  },
  {
    "axis": "z",
    "feature": "green",
    "r": 0.95,
    "var": 0.147
  }
];

export const photoMap = [
  {
    "slug": "award",
    "col": 0,
    "row": 0,
    "x": 0.7552,
    "y": 0.0059,
    "z": -0.1524
  },
  {
    "slug": "yc-paris",
    "col": 1,
    "row": 0,
    "x": 0.07,
    "y": -0.4513,
    "z": 0.049
  },
  {
    "slug": "yc-wifi",
    "col": 2,
    "row": 0,
    "x": -0.7642,
    "y": 0.2904,
    "z": -0.316
  },
  {
    "slug": "optics",
    "col": 3,
    "row": 0,
    "x": 0.5155,
    "y": 0.248,
    "z": -0.1603
  },
  {
    "slug": "cleanroom",
    "col": 4,
    "row": 0,
    "x": 0.2191,
    "y": 0.1103,
    "z": -0.0545
  },
  {
    "slug": "poster",
    "col": 0,
    "row": 1,
    "x": 0.4583,
    "y": -0.0994,
    "z": -0.0417
  },
  {
    "slug": "blackboard",
    "col": 1,
    "row": 1,
    "x": 0.2437,
    "y": -0.7338,
    "z": -0.0152
  },
  {
    "slug": "bike",
    "col": 2,
    "row": 1,
    "x": -0.3377,
    "y": 0.4551,
    "z": 0.1881
  },
  {
    "slug": "ridge",
    "col": 3,
    "row": 1,
    "x": -0.0534,
    "y": 0.286,
    "z": 0.9612
  },
  {
    "slug": "roadtrip",
    "col": 4,
    "row": 1,
    "x": -0.0425,
    "y": 0.6092,
    "z": 0.3555
  },
  {
    "slug": "glass",
    "col": 0,
    "row": 2,
    "x": -0.5429,
    "y": -0.2226,
    "z": -0.0417
  },
  {
    "slug": "eiffel",
    "col": 1,
    "row": 2,
    "x": -0.3144,
    "y": -0.754,
    "z": -0.1377
  },
  {
    "slug": "torii",
    "col": 2,
    "row": 2,
    "x": -1.0659,
    "y": 0.4179,
    "z": -0.3623
  },
  {
    "slug": "mask",
    "col": 3,
    "row": 2,
    "x": -0.4423,
    "y": -1.0475,
    "z": -0.1417
  },
  {
    "slug": "panda",
    "col": 4,
    "row": 2,
    "x": -0.1884,
    "y": 0.9247,
    "z": -0.1749
  },
  {
    "slug": "dinner",
    "col": 0,
    "row": 3,
    "x": 0.0882,
    "y": 1.0827,
    "z": -0.1343
  },
  {
    "slug": "students",
    "col": 1,
    "row": 3,
    "x": 0.3304,
    "y": 0.8474,
    "z": -0.1377
  },
  {
    "slug": "stadium",
    "col": 2,
    "row": 3,
    "x": 0.6961,
    "y": -0.3203,
    "z": -0.0753
  },
  {
    "slug": "starry",
    "col": 3,
    "row": 3,
    "x": 0.3828,
    "y": -0.4373,
    "z": -0.1818
  },
  {
    "slug": "tokyo",
    "col": 4,
    "row": 3,
    "x": -0.6101,
    "y": -0.5854,
    "z": -0.1251
  },
  {
    "slug": "deodar",
    "col": 0,
    "row": 4,
    "x": -0.2716,
    "y": -0.4045,
    "z": 1.0
  },
  {
    "slug": "clouds",
    "col": 1,
    "row": 4,
    "x": 0.6252,
    "y": -0.6608,
    "z": -0.1576
  },
  {
    "slug": "dog",
    "col": 2,
    "row": 4,
    "x": 0.2488,
    "y": 0.4393,
    "z": -0.1435
  }
];
