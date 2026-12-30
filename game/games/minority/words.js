/* Odd ones in: every word, [English, Thai]. A key may exist only once in the whole project. */
(function (root) {
  'use strict';
  root.Text.add({
    minority: ['Odd ones in', 'เสียงข้างน้อยรอด'],
    minorityHow: ['Pick a side. The smaller side stays in.', 'เลือกหนึ่งฝั่ง ฝั่งที่คนน้อยกว่าได้ไปต่อ'],
    do_pick: ['Open the question', 'เปิดคำถาม'],
    do_reveal: ['Show the sides', 'เฉลย'],
    do_again: ['Next question', 'คำถามต่อไป'],
    do_cut: ['Lights out', 'เริ่มดับไฟ'],
    askMinority: ['Which side will be smaller?', 'ฝั่งไหนคนจะน้อยกว่า?'],
    answered: ['{0} of {1} have picked', 'เลือกแล้ว {0} จาก {1} คน'],
    stays: ['stays in', 'ได้ไปต่อ'],
    tie: ['A tie! The board flipped a coin.', 'เท่ากัน! ระบบโยนเหรียญให้'],
    allSame: ['Everyone agreed. Nobody is out!', 'คิดเหมือนกันหมด ไม่มีใครตกรอบ!'],
    lightsOut: ['Lights out', 'ไฟดับทีละคน'],
    tapSide: ['Tap a side', 'แตะเลือกฝั่ง'],
    youPicked: ['You picked', 'คุณเลือก'],
    boardPicked: ['The board picked for you', 'ระบบเลือกให้คุณ'],
    stillThere: ['You’re still in!', 'คุณยังอยู่!'],
    counting2: ['Which side is smaller?', 'ฝั่งไหนน้อยกว่า?'],
    lightOn: ['Your light is on!', 'ไฟคุณยังติดอยู่!'],
    lightGone: ['Your light went out', 'ไฟคุณดับแล้ว'],
    q_minority_pick: ['{0} or {1}? The smaller side stays in', '{0} หรือ {1}? ฝั่งที่คนน้อยกว่าได้ไปต่อ'],
    q_minority_locked: ['Count together: 3, 2, 1!', 'นับพร้อมกัน 3 2 1!'],
    q_minority_locked_: ['Press on 1. Every phone counts at once', 'กดตอนนับถึง 1 ทุกเครื่องจะนับคะแนนพร้อมกัน'],
    q_reveal: ['{0} stays in! {1} left for {2} prizes', '{0} ได้ไปต่อ! เหลือ {1} คน ของ {2} ชิ้น'],
    q_reveal_: ['Say it after the phones finish counting', 'รอมือถือนับจบก่อน ค่อยพูด'],
    q_same: ['Everyone agreed. Nobody is out!', 'คิดเหมือนกันหมด ไม่มีใครตกรอบ!'],
    q_cut: ['Still lit? Hold your phone up!', 'ใครจอยังสว่าง ชูมือถือขึ้นเลย!'],
    q_cut_: ['The gold phones in the room go dark one by one', 'จอสีทองในห้องจะดับทีละเครื่อง'],
    c_mGoal: ['Pick the side you think fewer people will pick', 'เลือกฝั่งที่คิดว่าคนจะเลือกน้อยกว่า'],
    c_mMore: [
      'The smaller side stays in. We ask again until few enough are left for {0} prizes.',
      'ฝั่งที่คนน้อยกว่าได้ไปต่อ ถามซ้ำจนเหลือคนพอดีกับของ {0} ชิ้น',
    ],
    c_in: ['You are still in!', 'คุณได้ไปต่อ!'],
    c_out: ['You are out', 'คุณตกรอบแล้ว'],
    c_left: ['{0} people left for {1} prizes.', 'เหลือ {0} คน ของ {1} ชิ้น'],
    c_dLights: ['Lights out', 'ดับไฟ'],
    c_cut: ['Lights out, one by one', 'กำลังดับไฟทีละคน'],
    c_cutMore: ['The last {0} still lit win.', '{0} คนสุดท้ายที่ไฟยังติดได้ของรางวัล'],
    c_cutIn: ['Your light is still on!', 'ไฟของคุณยังติดอยู่!'],
    c_cutOut: ['You are not among the last', 'คุณไม่ได้อยู่ในกลุ่มสุดท้าย'],
    c_cutDone: ['These {0} win.', '{0} คนนี้คือผู้ชนะ'],
  });

  /* The two sides of each question. Change QUESTIONS in rules.js when you add one. */
  const QUESTIONS = [
    // the first one always opens the night
    [
      ['Floor 7', 'ชั้น 7'],
      ['Floor 8', 'ชั้น 8'],
    ],
    [
      ['Sold too early', 'ขายหมู'],
      ['Stuck at the top', 'ติดดอย'],
    ],
    [
      ['Trust the chart', 'เชื่อกราฟ'],
      ['Trust the horoscope', 'เชื่อดวง'],
    ],
    [
      ['High risk, racing heart', 'เสี่ยงสูง ใจเต้นแรง'],
      ['Low risk, sound sleep', 'เสี่ยงต่ำ หลับสบาย'],
    ],
    [
      ['Check the port every hour', 'เปิดดูพอร์ตทุกชั่วโมง'],
      ['Forgot the port password', 'ลืมรหัสเข้าพอร์ต'],
    ],
    [
      ['Save for retirement', 'ออมไว้ใช้ตอนเกษียณ'],
      ['Save for shabu tonight', 'ออมไว้กินชาบูเย็นนี้'],
    ],
    [
      ['Bigger bonus', 'โบนัสเพิ่ม'],
      ['More days off', 'วันหยุดเพิ่ม'],
    ],
    [
      ['The market is green', 'ตลาดเขียวทั้งกระดาน'],
      ['The buffet is free', 'บุฟเฟต์ฟรีทั้งโต๊ะ'],
    ],
    [
      ['A meeting that could be an email', 'ประชุมที่ส่งเมลก็จบ'],
      ['An email that needs a meeting', 'เมลที่ต้องประชุมถึงจะเข้าใจ'],
    ],
    [
      ['report_final', 'report_final'],
      ['report_final_real_v3', 'report_final_จริงๆ_v3'],
    ],
    [
      ['Average down', 'ถัวไปก่อน'],
      ['Cut the loss', 'คัตแล้วนอน'],
    ],
    [
      ['Long-term investor', 'สายถือยาว'],
      ['Long-lunch investor', 'สายพักเที่ยงยาว'],
    ],
  ];
  root.Text.questions = QUESTIONS;
  root.Text.side = (v, side) => QUESTIONS[v.q][side][root.Text.lang === 'th' ? 1 : 0];
})(globalThis);
