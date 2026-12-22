import type { Craft } from '../../../orbit/budget';
import type { Orbit } from '../../../orbit/kepler';
import type { Plan } from '../../../orbit/maneuvers';
import type { FiniteFlight } from '../../../orbit/oe-finite';

export const finiteTitle = {
  th: 'การจุดเครื่องยนต์แบบมีระยะเวลา', en: 'Finite burns', ru: 'Импульсы конечной длительности',
};
export type Language = keyof typeof finiteTitle;
export const slot = { th: 0, en: 1, ru: 2 } as const;

export const plannerWords = {
  empty: ['ตรวจยืนยันวิถีไม่ได้', 'No verified transfer', 'Перелёт не подтверждён'],
  plane: ["กำหนดระนาบเป้าหมาย", "Set target plane", "Задать плоскость цели"],
  angle: ["ผลต่างมุมจากโหนดขึ้น (Δu)", "Offset from each ascending node (Δu)", "Разность аргументов широты (Δu)"],
  incl: ["ความเอียง", "Inclination", "Наклонение"],
  node: ["ลองจิจูดของโหนดขึ้น (Ω)", "Ascending node (Ω)", "Долгота восходящего узла (Ω)"],
  j2note: ["แก้วิถีตามการเลื่อนของวงโคจรจากความป่องของโลก ช่องว่างคือกรณีที่ตรวจยืนยันไม่ได้หรือวิถีลงต่ำเกินไป", "Corrected for the secular drift from the Earth's bulge. Blank cells are unverified or too low.", "Учтён вековой дрейф из-за сжатия Земли. Пустые ячейки соответствуют непроверенным или слишком низким траекториям."],
  cancel: ["หยุดคำนวณ", "Stop calculation", "Остановить расчёт"],
  busy: ["กำลังคำนวณ…", "Calculating…", "Идёт расчёт…"],
  failed: ["คำนวณไม่สำเร็จ ลองอีกครั้ง", "Calculation failed. Try again.", "Сбой расчёта. Повторите попытку."],
  unresolved: ["ตรวจยืนยันวิถีไม่ได้ ลองเปลี่ยนแผนหรือปรับแรงขับ", "Could not verify the transfer. Try another plan or thrust level.", "Не удалось подтвердить перелёт. Измените план или тягу."],
  reserve: ["เชื้อเพลิงคงเหลือ", "Propellant left", "Остаток топлива"],
  mass: ["มวลรวม", "Wet mass", "Полная масса"],
  stopped: ["หยุดคำนวณแล้ว", "Calculation stopped", "Расчёт остановлен"],
  retry: ["คำนวณอีกครั้ง", "Recalculate", "Пересчитать"],
  planeNote: ["Δu วัดจากโหนดขึ้นของแต่ละระนาบ ณ เวลาอ้างอิง", "Δu is measured from each plane’s own ascending node at epoch.", "Δu отсчитывается от восходящего узла каждой орбиты на эпоху."],
  gridNote: ["ช่องว่างคือวิถีที่ตรวจยืนยันไม่ได้หรือลงต่ำเกินไป", "Blank cells are unverified or too low.", "Пустые ячейки соответствуют непроверенным или слишком низким траекториям."],
} as const;

export interface FiniteContext {
  epoch: number;
  planStart: number;
  selected: boolean;
  plan: Plan | null;
  planName: string;
  target?: Orbit;
  j2: boolean;
  craft: Craft;
  locked: boolean;
  apply(flight: FiniteFlight, craft: Craft, j2: boolean, current: boolean): boolean;
}
