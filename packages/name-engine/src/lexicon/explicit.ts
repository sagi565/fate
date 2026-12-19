// The ONLY thing Fate blocks: pornographic / explicitly sexual names (owner override #3).
// Profanity, religion, celebrities, copyrighted characters and staff names are allowed.
//
// Two tiers keep false positives (the "Scunthorpe problem") near zero:
//   SUBSTRING  — unambiguous terms that never occur inside innocent words.
//   WORD       — ambiguous terms that only block when they are a whole segment of a
//                cleanly segmented name (BigDick → blocked, Dickens / Peacock → fine).

export const EXPLICIT_SUBSTRING = `
  porn hentai blowjob handjob rimjob footjob titjob cumshot cumslut cumdump creampie gangbang bukkake
  deepthroat dildo buttplug orgasm masturbat jerkoff jackoff fellatio cunnilingus camgirl onlyfans
  xvideos xhamster brazzers redtube youporn sexslave sextoy incest bestiality zoophil lolicon shotacon
  pedophil childporn slut whore boobs jizz nsfw bdsm bondage gloryhole threesome pornstar
`;

export const EXPLICIT_WORD = `
  sex anal cock cocks dick dicks cum tits titty titties boob boobies penis vagina clit pussy vulva
  anus milf dilf gilf xxx nude nudes fap rape rapist pedo semen
`;
