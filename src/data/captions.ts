import type { PhotoCaptionMeta } from '../utils/photoDiscovery';

/**
 * Curated captions and rich SEO alt text for photographs placed inside:
 *   - src/photos/close-focus/
 *   - src/photos/outdoor/
 *   - src/photos/fantasy/
 *
 * Key format: "<folder>/<filename without extension>"
 * If you add new photos without listing them here, they still load automatically
 * with their exact natural aspect ratio and a clean space below the frame.
 */
export const PHOTO_CAPTIONS: Record<string, PhotoCaptionMeta> = {
  // CLOSE FOCUS (10)
  'close-focus/01-food-still-life-raw-egg-yolk-carton-karina-aleksandrova-axxxkxxxa': {
    title: 'SOLAR BREAK',
    subtitle: 'Still life, Raw yolk & cardboard relief',
    aspectRatio: 1800 / 1200,
    alt: 'Overhead grid of brown eggs in a textured pulp carton with one cracked shell revealing a luminous orange yolk — food and still life photography by Karina Aleksandrova (AxxxKxxxA)',
  },
  'close-focus/02-fine-art-still-life-smoked-fish-antique-plate-axxxkxxxa': {
    title: 'GILDED SYMMETRY',
    subtitle: 'Still life, Smoked fish & vintage enamel',
    aspectRatio: 1412 / 1800,
    alt: 'Symmetrical golden smoked fish head centered on an ornate antique red-and-black floral plate against dark slate — fine art still life photography by Karina Aleksandrova (AxxxKxxxA)',
  },
  'close-focus/03-abstract-food-photography-french-fries-tonal-gradient-axxxkxxxa': {
    title: 'THERMAL SCALE',
    subtitle: 'Tonal study, Fourteen degrees of heat',
    aspectRatio: 1226 / 1800,
    alt: 'Overhead abstract gradient of fourteen french fries arranged from pale raw potato to charred black on crisp white parchment — abstract food photography by Karina Aleksandrova (AxxxKxxxA)',
  },
  'close-focus/04-editorial-food-photography-heirloom-tomatoes-daylight-prism-axxxkxxxa': {
    title: 'AFTERNOON PRISM',
    subtitle: 'Natural daylight, Heirloom tomatoes & lace',
    aspectRatio: 1800 / 1330,
    alt: 'Colorful cherry tomatoes in a dark handmade ceramic dish on a white lace tablecloth crossed by sunlight and a subtle rainbow prism — editorial food photography by Karina Aleksandrova (AxxxKxxxA)',
  },
  'close-focus/05-minimalist-still-life-egg-yolk-pressed-glass-karina-aleksandrova': {
    title: 'AMBER SUSPENSION',
    subtitle: 'Macro study, Pressed glass & soft light',
    aspectRatio: 1800 / 1010,
    alt: 'Raw egg yolk resting in the center of a translucent beaded glass plate illuminated softly against deep shadow — minimalist still life food photography by Karina Aleksandrova (AxxxKxxxA)',
  },
  'close-focus/06-botanical-still-life-purple-lilac-antique-brass-axxxkxxxa': {
    title: 'MAY VESSEL',
    subtitle: 'Botanical still life, Lilac & aged brass',
    aspectRatio: 1350 / 1800,
    alt: 'Overhead view of an antique filigree brass dish overflowing with purple lilac blossoms on textured pale plaster — botanical fine art still life photography by Karina Aleksandrova (AxxxKxxxA)',
  },
  'close-focus/07-award-winning-food-still-life-egg-yolks-silver-spoons-axxxkxxxa': {
    title: 'SILVER & SHELL',
    subtitle: 'Still life, Heirloom cutlery & weathered timber',
    aspectRatio: 1800 / 1253,
    alt: 'Bright yellow egg yolks cradled inside tarnished vintage silver spoons scattered with speckled quail eggshells on rustic wood — award-winning still life food photography by Karina Aleksandrova (AxxxKxxxA)',
  },
  'close-focus/08-macro-botanical-photography-calendula-blossom-fine-art-axxxkxxxa': {
    title: 'CALENDULA NOCTURNE',
    subtitle: 'Botanical macro, Velvet petals in low light',
    aspectRatio: 1341 / 1800,
    alt: 'Close-up macro of a radiant amber calendula blossom surrounded by deep shadowed foliage — fine art botanical photography by Karina Aleksandrova (AxxxKxxxA)',
  },
  'close-focus/09-commercial-food-still-life-cherry-tomatoes-cast-iron-axxxkxxxa': {
    title: 'VINE ON IRON',
    subtitle: 'Food still life, Cast iron & dew',
    aspectRatio: 1800 / 1188,
    alt: 'Diagonal branch of red, orange, and green cherry tomatoes glistening with moisture on a black cast-iron oval skillet — commercial food still life photography by Karina Aleksandrova (AxxxKxxxA)',
  },
  'close-focus/10-editorial-still-life-heirloom-tomatoes-wooden-spoons-karina-aleksandrova': {
    title: 'WOODEN HARVEST',
    subtitle: 'Still life, Hand-carved spoons & raindrop sheen',
    aspectRatio: 1800 / 1303,
    alt: 'Overhead arrangement of wet heirloom cherry tomatoes and rustic carved wooden spoons across dark timber boards — editorial food still life photography by Karina Aleksandrova (AxxxKxxxA)',
  },

  // OUTDOOR (6)
  'outdoor/01-fine-art-window-photography-condensation-pink-roses-axxxkxxxa': {
    title: 'THROUGH CONDENSATION',
    subtitle: 'Window study, Mist & muted roses',
    aspectRatio: 1707 / 1800,
    alt: 'Painterly view through a white-framed window covered in condensation droplets revealing pink roses in a soft glowing vase — fine art photography by Karina Aleksandrova (AxxxKxxxA)',
  },
  'outdoor/02-black-and-white-street-photography-overhead-pedestrians-axxxkxxxa': {
    title: 'DIVIDED WALK',
    subtitle: 'Street study, Monochrome grain from above',
    aspectRatio: 1443 / 1800,
    alt: 'Black-and-white overhead street photograph framed through a blurred foreground opening showing two pedestrians separated by a center line — monochrome fine art photography by Karina Aleksandrova (AxxxKxxxA)',
  },
  'outdoor/03-abstract-architectural-photography-monochrome-concrete-shadow-axxxkxxxa': {
    title: 'SILENT WATCH',
    subtitle: 'Architectural study, Fluted concrete & shadow',
    aspectRatio: 1374 / 1800,
    alt: 'Monochrome architectural study of vertical ribbed concrete columns with twin surveillance cameras casting a crisp shadow — abstract architectural photography by Karina Aleksandrova (AxxxKxxxA)',
  },
  'outdoor/04-editorial-street-portrait-light-corridor-monochrome-karina-aleksandrova': {
    title: 'LIGHT CORRIDOR',
    subtitle: 'Street narrative, Hard noon stripes',
    aspectRatio: 1800 / 1234,
    alt: 'Black-and-white street portrait of a young girl standing quietly inside a slatted wooden passage striped with bright sunlight — editorial photography by Karina Aleksandrova (AxxxKxxxA)',
  },
  'outdoor/05-fine-art-urban-landscape-winter-snowfall-monochrome-axxxkxxxa': {
    title: 'WINTER DRIFT',
    subtitle: 'Urban landscape, Snowfall & solitary flight',
    aspectRatio: 1800 / 1454,
    alt: 'Atmospheric monochrome winter scene of falling snow over residential apartment blocks with a lone dark bird flying across the sky — fine art photography by Karina Aleksandrova (AxxxKxxxA)',
  },
  'outdoor/06-botanical-fine-art-photography-wild-daisies-black-and-white-axxxkxxxa': {
    title: 'AFTER RAIN',
    subtitle: 'Botanical study, Wild daisies on dark earth',
    aspectRatio: 1602 / 1800,
    alt: 'Overhead black-and-white photograph of wild white daisies blooming across rich dark granular soil — botanical fine art photography by Karina Aleksandrova (AxxxKxxxA)',
  },

  // FANTASY (4)
  'fantasy/01-surreal-fine-art-photography-stone-chalice-egg-yolk-karina-aleksandrova': {
    title: 'THE CHALICE',
    subtitle: 'Visual art, Raw stone & morning quiet',
    aspectRatio: 3584 / 4800,
    alt: 'Surreal portrait of a pale woman in a black dress with a white collar seated behind a rough stone chalice holding a soft-boiled egg with dripping golden yolk — fine art conceptual photography by Karina Aleksandrova (AxxxKxxxA)',
  },
  'fantasy/02-conceptual-fine-art-portrait-limestone-boot-roses-axxxkxxxa': {
    title: 'WEIGHT OF BLOOM',
    subtitle: 'Visual art, Limestone, leather & faded roses',
    aspectRatio: 1350 / 1800,
    alt: 'Sculptural fine-art study of a woman balancing a rough limestone slab topped with a worn black leather boot filled with pale roses against a slate-blue backdrop — conceptual fine art photography by Karina Aleksandrova (AxxxKxxxA)',
  },
  'fantasy/03-surreal-editorial-still-life-specimen-glass-fish-axxxkxxxa': {
    title: 'SPECIMEN IN GLASS',
    subtitle: 'Visual art, Brushed steel & daylight tile',
    aspectRatio: 2688 / 3600,
    alt: 'Surreal composition of a woman in a black dress with white collar gazing down at an iridescent blue-and-coral fish resting inside a heavy glass tray on a stainless steel table — surreal editorial photography by Karina Aleksandrova (AxxxKxxxA)',
  },
  'fantasy/04-minimalist-conceptual-still-life-rye-bread-carved-stone-axxxkxxxa': {
    title: 'DAILY STONE',
    subtitle: 'Visual art, Carved limestone & rye',
    aspectRatio: 1800 / 2400,
    alt: 'Minimalist still life of a single slice of dark rye bread placed in the hollow of a thick raw-edged stone slab on a matte slate table — minimalist conceptual food still life photography by Karina Aleksandrova (AxxxKxxxA)',
  },
};
