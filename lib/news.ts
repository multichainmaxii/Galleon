/** Words for The Evening Cinder. Everything here is made up for fun except POSTS, which must only ever hold real ones. */
export type Story = { id: string; title: string; /** one line under the headline */ standfirst: string; body: readonly string[] };
export type Notice = { id: string; title: string; text: string };
/** `time` is unix seconds. */
export type Post = { id: string; text: string; time: number; url: string };

export const LORE: readonly Story[] = [
  {
    id: "crooked-row", title: "Why the Row Will Not Stand Up Straight", standfirst: "The builders were told to follow the ember. It did not hurry, and it did not go straight.",
    body: [
      "Long before the first shop sign, a single live ember rolled down the hill and took its time about it. It stopped to look at a puddle. It went round a sleeping badger. Where it had been, the ground stayed warm.",
      "Sensible people build on warm ground, so they followed it, one doorstep at a time. That is why Emberwick Row has not one straight wall, and why the cobbles steam when it rains.",
    ],
  },
  {
    id: "corvina", title: "Miss Pennyfeather Opens an Account", standfirst: "The magpie who found so much gold she had to invent somewhere to put it.",
    body: [
      "Corvina Pennyfeather came to the Row with one waistcoat, one eyeglass and a nest that had begun to creak. She had collected every shiny thing for forty miles, and she had written each one down.",
      "Neighbours asked her to mind their coins as well. She agreed on two conditions: that nobody call it hoarding, and that the ledger lie open on the counter for all to read. She still dusts it every evening with her own tail.",
    ],
  },
  {
    id: "first-burn", title: "The Night the First Coin Went Up Green", standfirst: "It was meant to be a candle. It turned out to be a tradition.",
    body: [
      "The lamps had failed, and Corvina was cross. She held up a single golden galleon to catch the moonlight, sneezed, and dropped it in the Ember Vault's old brazier. The fire went green from hearth to chimney and every window on the Row lit up at once.",
      "Nobody has ever got that coin back. That is rather the point of it. The next morning a wand was found leaning on the bank door, humming, with a label that said PAID.",
    ],
  },
  {
    id: "cloud-whale", title: "The Cloud Who Came for the Lanterns", standfirst: "Her name was Ottermere, she was mostly weather, and the chimneys still talk about her.",
    body: [
      "One wet dusk, long ago, a cloud came down for a closer look at the lamps and got stuck between two gables. She had opinions about it. The lamplighter tied a lantern to her so that nobody would walk into her, and she wore it with enormous dignity.",
      "The wind freed her by morning, but the fog has come down every evening since, looking for its lantern. If it curls round your boots, it means no harm. Hold your light up and let it see.",
    ],
  },
  {
    id: "clinkling", title: "How to Befriend a Clinkling", standfirst: "Step one: stop looking for it. You can hear exactly where it is.",
    body: [
      "Clinklings are born soft and pink-nosed under the bank stairs, and they pick up brass coins the way a jumper picks up fluff. By spring they are fully armoured and extremely pleased about it.",
      "They cannot sneak. They have tried. Offer a warm button, say something kind about the shine, and you will jingle everywhere you go for the rest of your days.",
    ],
  },
  {
    id: "cinderfox-mossbear", title: "The Great Lamp-Lighting Wager", standfirst: "Cinderfox against Mossbear, one hundred lamps, no running.",
    body: [
      "The Cinderfoxes swore they could light the whole Row before the kettle boiled. The Mossbears swore they could do it properly. The foxes finished first, with ninety-nine lamps lit and one weathercock on fire.",
      "The bears arrived an hour later, relit the hundredth, put out the weathercock and brought sandwiches. Both guilds claim the win. Russet and pine, moss and plum: ask either side, but only if you have the evening free.",
    ],
  },
  {
    id: "moonhare-stormwhale", title: "The Ballad of the Late Tide", standfirst: "The Moonhares keep perfect time. The Stormwhales keep perfect weather. It took a while to agree on a picnic.",
    body: [
      "A Moonhare is never late; the moment simply waits for them. A Stormwhale is never early; the tide has to come too. When the two guilds planned one party, it was held at midnight, in a puddle, in a gale.",
      "It is still spoken of as the best picnic the Row has ever known. Heather and cream danced with slate and copper until the puddle ran out of water.",
    ],
  },
];

export const NEWS: readonly Notice[] = [
  { id: "six-doors", title: "Six doors, all of them open", text: "Wands at Thistle & Spark, companions at The Purring Cauldron, finery at Moonthread & Hem, letters at Hoot & Quill, stories here in The Evening Cinder, and green fire at The Ember Vault." },
  { id: "for-good", title: "What burns stays burned", text: "A coin that goes up in green does not come back, not for kings and not for magpies. Read the price twice, then enjoy the fire." },
  { id: "numbered", title: "Some shelves are numbered", text: "Twenty-five First Lights, fifteen Moon Moths and forty Robes of Running Gold. When a shelf is bare, it stays bare." },
  { id: "free-face", title: "A splendid face costs nothing", text: "Hair, robe, grin and general roundness are free at the wizard builder. Change your mind as often as you like. The mirror enjoys the company." },
  { id: "pretend-gold", title: "Look for the demo ribbon", text: "When it is showing, the gold is pretend, the fire is for show and your wallet is left in peace." },
  { id: "secret-words", title: "Keep your secret words secret", text: "Nobody on the Row will ever ask for your recovery phrase. Not the bank, not the owls, not even a very charming toad." },
  { id: "for-fun", title: "A note from the bank", text: "The Row is here for delight. Things you burn for are for wearing and showing off, and are no promise of profit." },
];

/**
 * Real posts from x.com/GalleonBank, newest first. Used when X will not answer. Leave it empty
 * rather than make one up. To add one, open the post, copy its link and its exact words:
 *
 *   { id: "1234567890123456789", text: "The exact words of the post", time: 1767100000, url: "https://x.com/GalleonBank/status/1234567890123456789" },
 *
 * `id` is the number at the end of the link. `time` is when it was posted, in unix seconds:
 * Math.floor(Date.parse("2026-12-30T18:00:00Z") / 1000) in any browser console works it out.
 */
export const POSTS: readonly Post[] = [];
