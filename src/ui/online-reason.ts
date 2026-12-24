/**
 * Why an online source could not be used, in the page's language. The providers (src/provider/) say it in English,
 * as the browser does for a network that fails; the notes that show it are in three languages.
 */
import { getLang, type Lang } from '../i18n';

const WORDS = {
  th: {
    late: 'ไม่ได้รับคำตอบภายใน {s} วินาที', status: '{host} ตอบกลับด้วยรหัส {code}', again: ' ขอใหม่ได้หลัง {date}',
    network: 'ติดต่อแหล่งข้อมูลหรืออ่านคำตอบไม่ได้', other: 'อ่านคำตอบไม่ได้', snapshot: 'ข้อมูลที่มาพร้อมแอป',
  },
  ru: {
    late: 'нет ответа за {s} с', status: '{host} ответил кодом {code}', again: ', новый запрос не раньше {date}',
    network: 'нет связи с источником или его ответ нельзя прочитать', other: 'ответ не удалось прочитать', snapshot: 'сервер приложения',
  },
};

export function reasonText(reason: string, lang: Lang = getLang()): string {
  if (lang === 'en') return reason;
  const w = WORDS[lang];
  const late = /^no answer within (\S+) s$/.exec(reason);
  if (late) return w.late.replace('{s}', late[1]);
  const status = /^(\S+|the snapshot of \S+) answered (\d+)(?:; not asked again before (\S+))?$/.exec(reason);
  if (status) {
    const said = w.status.replace('{host}', status[1].includes(' ') ? w.snapshot : status[1]).replace('{code}', status[2]);
    return status[3] ? `${said}${w.again.replace('{date}', new Date(status[3]).toLocaleString(lang, { dateStyle: 'medium', timeStyle: 'short', timeZone: 'UTC' }) + ' UTC')}` : said;
  }
  // Chromium's, Firefox's and Safari's words for a request that did not reach the source, or whose answer lacks the
  // header that lets a page read it: a browser does not tell the two apart
  return /^(Failed to fetch|NetworkError|Load failed)/.test(reason) ? w.network : w.other;
}
