export interface AnimeMascot {
  id: string;
  name: string;
  native: string;
  series: string;
  imageUrl: string;
  accentHex: string;
  softBg: string;
  quote: string;
  moodTag: string;
}

/**
 * Verified official character portraits from AniList CDN (s4.anilist.co).
 * Zero generated assets — all sourced directly from the internet.
 */
export const ANIME_MASCOTS: AnimeMascot[] = [
  {
    id: "anya",
    name: "Anya Forger",
    native: "アーニャ",
    series: "SPY × FAMILY",
    imageUrl: "https://s4.anilist.co/file/anilistcdn/character/large/b138100-4Li0tWRCa5bQ.png",
    accentHex: "#E892B5",
    softBg: "rgba(232, 146, 181, 0.14)",
    quote: "Waku waku! Let's find a 10/10 show hiding in your backlog!",
    moodTag: "Excited Scout",
  },
  {
    id: "frieren",
    name: "Frieren",
    native: "フリーレン",
    series: "Frieren: Beyond Journey's End",
    imageUrl: "https://s4.anilist.co/file/anilistcdn/character/large/b176754-PCnpqIOkjhFk.png",
    accentHex: "#7C8CF8",
    softBg: "rgba(124, 140, 248, 0.14)",
    quote: "Even a short 12-episode journey is worth remembering.",
    moodTag: "Quiet Curator",
  },
  {
    id: "bocchi",
    name: "Hitori Gotou",
    native: "後藤ひとり",
    series: "BOCCHI THE ROCK!",
    imageUrl: "https://s4.anilist.co/file/anilistcdn/character/large/b257562-Ru35NYPfsqhY.png",
    accentHex: "#E892B5",
    softBg: "rgba(232, 146, 181, 0.12)",
    quote: "P-picking from Plan-to-Watch is scary… so I ranked them for you!",
    moodTag: "Backlog Buddy",
  },
  {
    id: "luffy",
    name: "Monkey D. Luffy",
    native: "ルフィ",
    series: "ONE PIECE",
    imageUrl: "https://s4.anilist.co/file/anilistcdn/character/large/b40-MNypXsxSRb1R.png",
    accentHex: "#E5A95C",
    softBg: "rgba(229, 169, 92, 0.14)",
    quote: "Spotted a Sequel tag? Sounds like another season worth setting sail for!",
    moodTag: "Adventure Buddy",
  },
  {
    id: "mob",
    name: "Shigeo Kageyama",
    native: "モブ",
    series: "Mob Psycho 100",
    imageUrl: "https://s4.anilist.co/file/anilistcdn/character/large/b89616-dXmdOc7L6SDi.png",
    accentHex: "#6BC49A",
    softBg: "rgba(107, 196, 154, 0.14)",
    quote: "Good anime doesn't need to be in the top 10. Hidden gems count too.",
    moodTag: "Calm Sage",
  },
  {
    id: "chopper",
    name: "Tony Tony Chopper",
    native: "チョッパー",
    series: "ONE PIECE",
    imageUrl: "https://s4.anilist.co/file/anilistcdn/character/large/b309-H64NhbJ2ywIQ.jpg",
    accentHex: "#E5A95C",
    softBg: "rgba(229, 169, 92, 0.13)",
    quote: "Calling my taste great doesn't make me happy or anything! …Okay maybe a little.",
    moodTag: "Cheer Captain",
  },
];
