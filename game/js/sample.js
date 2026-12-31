/* Made-up guests and prizes, and what the made-up guests do. */
(function (root) {
  'use strict';
  const NAMES =
    'Ploy,Bank,Mint,Beam,Fern,Golf,Nan,Arm,Pim,Tong,Ice,Boss,May,Film,Gift,Oat,June,Best,Bow,Art,Kwan,Non,Praew,Tum,Joy,Pete,Fah,Win,Noon,Max,Aom,Jack,Bell,Tee,Som,Earth,Pang,Knot,Mook,ก้อย,ตั้ม,แนน,โอ๊ต,ฝน,บอย,อ้อม,เจ,หนิง,ต้น,ปุ้ย,เอก,แอน,นัท,ส้ม,เบิร์ด,จูน,กบ,ตาล,วิน,เมย์,ป๊อป,ออย,แบงค์,นุ่น,ไผ่,แก้ว,ดิว,มิ้นท์,ฟ้าใส,กันต์,ชมพู่,ปอนด์,เตย,ภูมิ,อุ้ม,ข้าวฟ่าง,น้ำหวาน,เก่ง'.split(
      ',',
    );
  const ABSENT = [7, 18, 26, 38, 49, 57, 66, 74],
    NONE = [12, 30, 45, 60, 71],
    LOST = [22, 53];
  const sample = () => ({
    guests: NAMES.map((name, i) => ({
      name,
      here: !ABSENT.includes(i),
      phone: NONE.includes(i) || ABSENT.includes(i) ? 'none' : LOST.includes(i) ? 'off' : 'on',
      noPhone: NONE.includes(i),
    })),
    quiz: {
      ask: 'Add up the years everyone here has worked with us. How many?|อายุงานของทุกคนในห้องนี้ รวมกันได้กี่ปี?',
      unit: 'years|ปี',
      answer: 512,
    }, // made up
    rounds: [
      {
        game: 'minority',
        prizes: [
          'Coffee card|บัตรกาแฟ',
          'Umbrella|ร่ม',
          'Tumbler|แก้วเก็บเย็น',
          'Snack box|กล่องขนม',
          'Tote bag|ถุงผ้า',
          'Desk lamp|โคมไฟ',
          'Neck pillow|หมอนรองคอ',
        ],
      },
      {
        game: 'sell',
        prizes: [
          'Movie tickets|ตั๋วหนัง',
          'Power bank|พาวเวอร์แบงก์',
          'Blanket|ผ้าห่ม',
          'Backpack|กระเป๋าเป้',
          'Lunch box|กล่องข้าว',
          'Mini fan|พัดลมพกพา',
          'Board game|บอร์ดเกม',
        ],
      },
      {
        game: 'minority',
        prizes: [
          'Earbuds|หูฟังไร้สาย',
          'Smart scale|เครื่องชั่ง',
          'Kettle|กาต้มน้ำ',
          'Speaker|ลำโพง',
          'Buffet for two|บุฟเฟต์สองที่',
          'Toaster|เครื่องปิ้งขนมปัง',
          'Keyboard|คีย์บอร์ด',
        ],
      },
      {
        game: 'stop',
        slow: true,
        prizes: [
          'Rice cooker|หม้อหุงข้าว',
          'Air fryer|หม้อทอดไร้น้ำมัน',
          'Air purifier|เครื่องฟอกอากาศ',
          'Coffee machine|เครื่องชงกาแฟ',
          'Smart watch|สมาร์ทวอทช์',
        ],
      },
      {
        game: 'guess',
        slow: true,
        prizes: [
          'Robot vacuum|หุ่นยนต์ดูดฝุ่น',
          'Tablet|แท็บเล็ต',
          '55-inch TV|ทีวี 55 นิ้ว',
          'Gold necklace|สร้อยคอทองคำ',
        ],
      },
    ],
  });

  /* They use the same actions as a real phone, and see only the public view. */
  let key = '',
    of = null,
    plan = new Map();
  function play(s, act, me, rand = Math.random) {
    const v = root.Engine.view(s),
      now = `${s.r}/${s.phase}/${s.asked.length}`;
    const bots = (ids) => ids.filter((id) => id !== me && root.Engine.guest(s, id).phone === 'on'),
      bot = s.phase === 'offer' ? OFFER : v.game ? root.Games.views[v.game].bot : null;
    if (now !== key || of !== s) {
      key = now;
      of = s;
      plan = new Map(bot ? bot.plan(s, v, bots, rand) : []);
    }
    for (const [id, p] of plan) {
      if (id === me || p.done) continue;
      if (bot.early && bot.early(s, v, p)) p.at = Math.min(p.at, s.t);
      if (s.t >= p.at) {
        p.done = true;
        act({ ...bot.move(s, p, rand), id });
      }
    }
  }
  const OFFER = {
    plan: (s, v, bots, rand) => bots(v.winners.map((w) => w.id)).map((id) => [id, { at: s.t + 1500 + rand() * 7000 }]),
    move: (s, p, rand) => ({ type: 'answer', risk: rand() < 0.22 }),
  };
  root.Sample = { make: sample, play };
})(globalThis);
