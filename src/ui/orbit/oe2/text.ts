// Only fetched with the opt-in frame viewer. All three translations share the same keys.
export const text = {
  th: {
    subtitle: "เลือกกรอบอ้างอิงเพื่อเปรียบเทียบตำแหน่งและความเร็วของดาวเทียมดวงเดียวกัน ณ ขณะเดียวกัน",
    times: "มาตราเวลา",
    timesub: "ตัวเลขข้างชื่อบอกผลต่างจาก UTC",
    timing: "UT1 อิงการหมุนของโลก ส่วน TAI และ TT อิงเวลาปรมาณู",
    point: "จุดบนพื้นโลกใต้ดาวเทียม",
    geo: [
      "ละติจูด",
      "ลองจิจูด",
      "ความสูงดาวเทียมเหนือทรงรี"
    ],
    state: "กรอบอ้างอิง",
    axis: "แกน",
    position: "ตำแหน่ง",
    velocity: "ความเร็ว",
    note: "จุดบนพื้นโลกยังอยู่ที่เดิมเมื่อเปลี่ยนกรอบอ้างอิง",
    GCRF: "กรอบอ้างอิงท้องฟ้าที่มีจุดกำเนิดอยู่ที่ศูนย์กลางโลก",
    EME2000: "อ้างอิงเส้นศูนย์สูตรเฉลี่ยและวิษุวัตเฉลี่ยที่ยุค J2000.0 แนวแกนต่างจาก GCRF เล็กน้อย",
    TEME: "กรอบที่ใช้กับ SGP4 อิงเส้นศูนย์สูตรจริงและวิษุวัตเฉลี่ย",
    ITRF: "กรอบที่หมุนไปกับโลก ความเร็วที่แสดงอ้างอิงกรอบหมุนนี้",
    origin: "กรอบต้นทาง TEME · เวลาที่ใช้เปรียบเทียบ",
    refresh: "ใช้เวลาปัจจุบันในหน้า Sky",
    data: "ใช้ข้อมูลการหมุนของโลกจากตาราง",
    held: "เวลานี้อยู่นอกตาราง ใช้ค่าการหมุนของโลกจากวันใกล้ที่สุด",
    none: "ไม่มีข้อมูลการหมุนของโลก สมมติให้ UT1 เท่ากับ UTC และการเคลื่อนขั้วเป็นศูนย์",
    unavailable: "ไม่มีพิกัด ณ เวลานี้ ลองเลือกเวลาอื่น"
  },
  en: {
    subtitle: "Switch frames to compare the position and velocity of the same satellite at the same instant.",
    times: "Time scales",
    timesub: "The offset beside each scale is relative to UTC.",
    timing: "UT1 follows Earth’s rotation. TAI and TT use atomic time.",
    point: "Subsatellite point",
    geo: [
      "Latitude",
      "Longitude",
      "Satellite height above ellipsoid"
    ],
    state: "Reference frame",
    axis: "Axis",
    position: "Position",
    velocity: "Velocity",
    note: "The point on Earth stays fixed when you switch frames.",
    GCRF: "A celestial reference frame with its origin at Earth’s centre.",
    EME2000: "The mean equator and equinox at J2000.0. Its axes differ slightly from GCRF.",
    TEME: "The frame used by SGP4, with the true equator and mean equinox.",
    ITRF: "This frame rotates with Earth. Velocity is relative to that rotating frame.",
    origin: "Input frame TEME · Comparison time",
    refresh: "Use current Sky time",
    data: "Earth orientation comes from the table.",
    held: "Time outside the table. Using the nearest available Earth orientation.",
    none: "No Earth orientation data. Assuming UT1 equals UTC and zero polar motion.",
    unavailable: "No coordinates at this time. Try another time."
  },
  ru: {
    subtitle: "Смените систему отсчёта и сравните положение и скорость одного спутника в один и тот же момент.",
    times: "Шкалы времени",
    timesub: "Рядом с каждой шкалой указана разница с UTC.",
    timing: "UT1 связано с вращением Земли. TAI и TT основаны на атомном времени.",
    point: "Подспутниковая точка",
    geo: [
      "Широта",
      "Долгота",
      "Высота спутника над эллипсоидом"
    ],
    state: "Система отсчёта",
    axis: "Ось",
    position: "Положение",
    velocity: "Скорость",
    note: "При смене системы отсчёта точка на Земле остаётся на месте.",
    GCRF: "Небесная система отсчёта с началом в центре Земли.",
    EME2000: "Средний экватор и среднее равноденствие эпохи J2000.0. Оси немного отличаются от осей GCRF.",
    TEME: "Система SGP4 с истинным экватором и средним равноденствием.",
    ITRF: "Система вращается вместе с Землёй. Скорость указана относительно этой системы.",
    origin: "Исходная система TEME · Время сравнения",
    refresh: "Взять текущее время из Sky",
    data: "Параметры вращения Земли взяты из таблицы.",
    held: "Время вне таблицы. Взяты параметры вращения Земли на ближайшую дату.",
    none: "Нет данных о вращении Земли. Принято, что UT1 совпадает с UTC, а движение полюса равно нулю.",
    unavailable: "Для этого момента нет координат. Выберите другое время."
  }
} as const;
