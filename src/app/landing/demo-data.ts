/**
 * Answers recorded from the app itself, asked about public/samples/photosynthesis-notes.pdf
 * (first sentence of each). `paragraphs` is the full text of the cited page.
 */
export interface DemoItem {
  question: string;
  answer: string;
  page: number;
  heading: string;
  paragraphs: string[];
  /** The exact sentence the citation points to. */
  sentence: string;
}

export const DEMO: DemoItem[] = [
  {
    question: 'Where does the oxygen that plants release come from?',
    answer: 'The oxygen that plants release comes from water, not from carbon dioxide.',
    page: 1,
    heading: '1. What photosynthesis does',
    paragraphs: [
      'Photosynthesis turns light energy into chemical energy that a plant can store. Plants, algae and some bacteria take in carbon dioxide and water, and make glucose and oxygen.',
      'The overall equation is 6 CO2 + 6 H2O + light = C6H12O6 + 6 O2. This is a summary only. The real process runs in two stages with many steps.',
      'The oxygen that plants release comes from water, not from carbon dioxide. Ruben and Kamen showed this in 1941 by labelling water with the isotope oxygen-18.',
      'In plant cells, photosynthesis happens inside chloroplasts. The green pigment chlorophyll absorbs mostly red and blue light and reflects green, which is why leaves look green.',
    ],
    sentence: 'The oxygen that plants release comes from water, not from carbon dioxide.',
  },
  {
    question: 'How much ATP and NADPH does one glucose need?',
    answer:
      'Building one glucose takes six turns of the Calvin cycle, which costs 18 ATP and 12 NADPH.',
    page: 3,
    heading: '3. The Calvin cycle',
    paragraphs: [
      'The second stage takes place in the stroma, the fluid around the thylakoids. It does not use light directly, but it depends on the ATP and NADPH made in the first stage.',
      'The enzyme rubisco attaches carbon dioxide to a five-carbon molecule called RuBP. Each fixed carbon dioxide gives two molecules of the three-carbon compound 3-PGA.',
      'Three turns of the cycle fix three molecules of carbon dioxide and release one molecule of the sugar G3P. This costs 9 ATP and 6 NADPH.',
      'Two G3P molecules are needed to build one glucose, so one glucose takes six turns of the cycle, 18 ATP and 12 NADPH.',
    ],
    sentence:
      'Two G3P molecules are needed to build one glucose, so one glucose takes six turns of the cycle, 18 ATP and 12 NADPH.',
  },
  {
    question: 'How do CAM plants save water?',
    answer:
      'CAM plants save water by opening their stomata at night and storing carbon dioxide as an acid until daylight.',
    page: 4,
    heading: '4. Limits and adaptations',
    paragraphs: [
      'The rate of photosynthesis depends on light intensity, carbon dioxide level and temperature. The factor in shortest supply sets the rate and is called the limiting factor.',
      'In hot, dry weather plants close their stomata to save water. Carbon dioxide then runs low and rubisco starts to bind oxygen instead. This wasteful process is called photorespiration.',
      'C4 plants avoid this by concentrating carbon dioxide around rubisco in bundle sheath cells. CAM plants open their stomata at night and store carbon dioxide as an acid until daylight.',
    ],
    sentence: 'CAM plants open their stomata at night and store carbon dioxide as an acid until daylight.',
  },
];
