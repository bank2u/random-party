/* Made-up guests and prizes, and what the made-up guests do. */
(function (root) {
  'use strict';
  const NAMES = 'Ploy,Bank,Mint,Beam,Fern,Golf,Nan,Arm,Pim,Tong,Ice,Boss,May,Film,Gift,Oat,June,Best,Bow,Art,Kwan,Non,Praew,Tum,Joy,Pete,Fah,Win,Noon,Max,Aom,Jack,Bell,Tee,Som,Earth,Pang,Knot,Mook,ก้อย,ตั้ม,แนน,โอ๊ต,ฝน,บอย,อ้อม,เจ,หนิง,ต้น,ปุ้ย,เอก,แอน,นัท,ส้ม,เบิร์ด,จูน,กบ,ตาล,วิน,เมย์,ป๊อป,ออย,แบงค์,นุ่น,ไผ่,แก้ว,ดิว,มิ้นท์,ฟ้าใส,กันต์,ชมพู่,ปอนด์,เตย,ภูมิ,อุ้ม,ข้าวฟ่าง,น้ำหวาน,เก่ง'.split(',');
  const ABSENT = [7, 18, 26, 38, 49, 57, 66, 74], NONE = [12, 30, 45, 60, 71], LOST = [22, 53];
  const sample = () => ({
    guests: NAMES.map((name, i) => ({ name, here: !ABSENT.includes(i), phone: NONE.includes(i) || ABSENT.includes(i) ? 'none' : LOST.includes(i) ? 'off' : 'on' })),
    rounds: [
      { game: 'minority', prizes: ['Coffee card|บัตรกาแฟ', 'Umbrella|ร่ม', 'Tumbler|แก้วเก็บเย็น', 'Snack box|กล่องขนม', 'Tote bag|ถุงผ้า', 'Desk lamp|โคมไฟ', 'Neck pillow|หมอนรองคอ'] },
      { game: 'minority', prizes: ['Movie tickets|ตั๋วหนัง', 'Power bank|พาวเวอร์แบงก์', 'Blanket|ผ้าห่ม', 'Backpack|กระเป๋าเป้', 'Lunch box|กล่องข้าว', 'Mini fan|พัดลมพกพา', 'Board game|บอร์ดเกม'] },
      { game: 'balloon', prizes: ['Earbuds|หูฟังไร้สาย', 'Smart scale|เครื่องชั่ง', 'Kettle|กาต้มน้ำ', 'Speaker|ลำโพง', 'Buffet for two|บุฟเฟต์สองที่', 'Toaster|เครื่องปิ้งขนมปัง', 'Keyboard|คีย์บอร์ด'] },
      { game: 'balloon', slow: true, prizes: ['Rice cooker|หม้อหุงข้าว', 'Air fryer|หม้อทอดไร้น้ำมัน', 'Air purifier|เครื่องฟอกอากาศ', 'Coffee machine|เครื่องชงกาแฟ', 'Smart watch|สมาร์ทวอทช์'] },
      { game: 'doors', slow: true, prizes: ['Robot vacuum|หุ่นยนต์ดูดฝุ่น', 'Tablet|แท็บเล็ต', '55-inch TV|ทีวี 55 นิ้ว', 'Gold necklace|สร้อยคอทองคำ'] },
    ],
  });

  /* They use the same actions as a real phone, and see only the public view. */
  let key = '', plan = new Map();
  function play(s, act, me) {
    const v = root.Engine.view(s), now = `${s.r}/${s.phase}/${s.asked.length}`, rand = Math.random;
    const bots = (ids) => ids.filter((id) => id !== me && root.Engine.guest(s, id).phone === 'on');
    if (now !== key) {
      key = now; plan = new Map();
      if (s.phase === 'pick') { const lean = 0.35 + rand() * 0.3; for (const id of bots(v.alive)) plan.set(id, { at: s.t + 900 + rand() * 13000, lean, move: v.game === 'doors' && rand() < 0.4 ? s.t + 13000 + rand() * 6000 : 0 }); }
      if (s.phase === 'ready') for (const id of bots(v.alive)) plan.set(id, { at: s.t + (rand() < 0.04 ? 1e9 : 600 + rand() * 7000) });
      if (s.phase === 'blow') for (const id of bots(v.alive)) plan.set(id, { at: s.t + 7000 + (rand() + rand()) * 14000 });
      if (s.phase === 'offer') for (const w of v.winners) if (bots([w.id]).length) plan.set(w.id, { at: s.t + 1500 + rand() * 7000 });
    }
    for (const [id, p] of plan) {
      if (id === me) continue;
      if (s.phase === 'blow' && !p.safe && v.holding.length <= v.n) { p.safe = true; p.at = Math.min(p.at, s.t + 400 + rand() * 1800); }
      if (!p.done && s.t >= p.at) {
        p.done = true;
        if (s.phase === 'pick') act({ type: 'pick', id, choice: v.game === 'doors' ? Math.floor(rand() ** 1.25 * 4) : rand() < p.lean ? 0 : 1 });
        if (s.phase === 'ready') act({ type: 'hold', id });
        if (s.phase === 'blow') act({ type: 'release', id });
        if (s.phase === 'offer') act({ type: 'answer', id, risk: rand() < 0.22 });
      }
      if (p.done && p.move && s.t >= p.move && s.phase === 'pick') {
        p.move = 0;
        const c = [0, 0, 0, 0]; for (const d of Object.values(s.g.picks)) c[d]++;
        act({ type: 'pick', id, choice: c.indexOf(Math.min(...c)) });
      }
    }
  }
  root.Sample = { make: sample, play };
})(globalThis);
