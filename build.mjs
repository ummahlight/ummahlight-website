import fs from 'node:fs';
import path from 'node:path';

// Build the public static website without copying server secrets or Netlify functions.
const dist = 'dist';
fs.rmSync(dist, { recursive: true, force: true });
fs.mkdirSync(dist, { recursive: true });
const publicFiles = ['index.html', 'style.css', 'app.js', 'enhancements.js', 'academy-expansion.js', 'exam-academy.js', 'exam-bank-expansion.js', 'learning-tools.js', 'adhan.js', 'quran-tutor.js', 'quran-tutor-data.js', 'quran-tutor.css', 'quran-video-campus.js', 'quran-video-campus.css', 'community.css', 'community-market.js', 'faith-tools.js', 'faith-tools.css', 'manifest.webmanifest', 'sw.js', 'icon.svg', 'icon-192.png', 'icon-512.png', 'robots.txt', 'sitemap.xml', '_headers', '_routes.json'];
for (const name of publicFiles) {
  if (fs.existsSync(name) && fs.statSync(name).isFile()) {
    fs.copyFileSync(name, path.join(dist, name));
  }
}
// Restore the two bundled full Hadith datasets to the production output.
fs.mkdirSync(path.join(dist,'data'),{recursive:true});
for(const name of ['nawawi40.json','qudsi40.json']) fs.copyFileSync(path.join('data',name),path.join(dist,'data',name));
if (!fs.existsSync(path.join(dist, 'index.html'))) throw new Error('Missing website entry point');
console.log('Prepared static site for Cloudflare Pages in dist/');

// Release provenance and revalidation; preserve any existing hosting headers.
const sha = process.env.CF_PAGES_COMMIT_SHA || process.env.GITHUB_SHA || '';
const branch = process.env.CF_PAGES_BRANCH || process.env.GITHUB_REF_NAME || '';
fs.writeFileSync(path.join(dist,'release.json'), JSON.stringify({commit:/^[a-f0-9]{40}$/i.test(sha)?sha:null,branch:branch||null,theme:'courtyard-ivory-study-hub-20261231',features:['ramadan-1448','ramadan-100-faq','ramadan-feeding','mobile-countdown-stack','ramadan-daily-deed-share','quran-ended-sequence','quran-offline-audio','automatic-adhan','adhan-voice-fajr','prayer-calendar-reminders','adhan-offline-delivery','nasheeds-one-ummah-one-heart','quran-real-teacher-lessons-133','beginner-letter-masterclass-28','foundation-20-enhanced','graded-video-campus','complete-qaida-17-chapters','embedded-continuous-playlists','six-learning-levels','academy-video-resume','community-market','community-prayer-service-centre','membership-registration-paused','private-admin-registration-totals','community-admin-moderation','market-business-directory','market-simple-registration','market-safe-retry','market-optional-registration','market-chunked-video-upload','market-self-publication','market-category-profile-pages','maqamat-translated-library','maqamat-native-text-reader','feature-directory-search','saved-feature-shortcuts','ramadan-personal-planner','private-study-notebook','hifz-recall-studio']})+'\n');
fs.appendFileSync(path.join(dist,'_headers'), '\n/\n  Cache-Control: no-cache\n/index.html\n  Cache-Control: no-cache\n/sw.js\n  Cache-Control: no-cache\n/manifest.webmanifest\n  Cache-Control: no-cache\n/community.css\n  Cache-Control: no-cache\n/community-market.js\n  Cache-Control: no-cache\n/faith-tools.js\n  Cache-Control: no-cache\n/faith-tools.css\n  Cache-Control: no-cache\n/release.json\n  Cache-Control: no-store\n');
