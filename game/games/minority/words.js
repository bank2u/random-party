/* Odd ones in: every word, [English, Thai]. A key may exist only once in the whole project. */
(function (root) {
  'use strict';
  root.Text.add({
    minority_name: ['Odd ones in', 'เสียงข้างน้อยรอด'],
    minority_how: ['Pick a side. The smaller side stays in.', 'เลือกหนึ่งฝั่ง ฝั่งที่คนน้อยกว่าได้ไปต่อ'],
    minority_do_pick: ['Open the question', 'เปิดคำถาม'],
    minority_do_pickAgain: ['Next question', 'คำถามต่อไป'],
    minority_do_cut: ['Lights out', 'เริ่มดับไฟ'],
    minority_all_whichIsSmaller: ['Which side will be smaller?', 'ฝั่งไหนคนจะน้อยกว่า?'],
    minority_all_pickedCount: ['{0} of {1} have picked', 'เลือกแล้ว {0} จาก {1} คน'],
    minority_all_sideStaysIn: ['stays in', 'ได้ไปต่อ'],
    minority_all_sideWins: ['all win a prize!', 'ได้รางวัลทุกคน!'],
    minority_all_spareFor: ['{0} more to give: drawn next from {1}', 'เหลืออีก {0} ชิ้น สุ่มให้ฝั่ง {1} ต่อ'],
    minority_all_stillAChance: ['You still have a chance!', 'ยังมีลุ้น!'],
    minority_all_tie: ['A tie! The board flipped a coin.', 'เท่ากัน! ระบบโยนเหรียญให้'],
    minority_all_everyoneAgreed: ['Everyone agreed. Nobody is out!', 'คิดเหมือนกันหมด ไม่มีใครตกรอบ!'],
    minority_all_nobodyPicked: ['Nobody picked. Another question!', 'ไม่มีใครเลือก ถามใหม่!'],
    minority_screen_spareHere: ['{0} more prizes, drawn from this side', 'เหลืออีก {0} ชิ้น สุ่มให้ฝั่งนี้ต่อ'],
    minority_screen_gaveUp: ['{0} did not pick in time and gave up', 'ไม่เลือกในเวลา สละสิทธิ์ {0} คน'],
    minority_log_timeUp: ['Time is up. {0} did not pick', 'หมดเวลา สละสิทธิ์ {0} คน'],
    minority_all_lightsOut: ['Lights out', 'ไฟดับทีละคน'],
    minority_phone_tapASide: ['Tap a side', 'แตะเลือกฝั่ง'],
    minority_phone_youPicked: ['You picked', 'คุณเลือก'],
    minority_phone_boardPicked: ['The board picked for you', 'ระบบเลือกให้คุณ'],
    minority_phone_youStayIn: ['You can still win!', 'คุณยังมีลุ้นอยู่!'],
    minority_phone_spareForYou: ['{0} more to give, drawn from your side', 'เหลืออีก {0} ชิ้น สุ่มให้ฝั่งคุณ'],
    minority_phone_countingSides: ['Which side is smaller?', 'ฝั่งไหนน้อยกว่า?'],
    minority_phone_yourLightIsOn: ['Your light is on!', 'ไฟคุณยังติดอยู่!'],
    minority_phone_yourLightWentOut: ['Your light went out', 'ไฟคุณดับแล้ว'],
    minority_say_pick: ['{0} or {1}? The smaller side stays in', '{0} หรือ {1}? ฝั่งที่คนน้อยกว่าได้ไปต่อ'],
    minority_tip_pick: [
      'It ends by itself. Count the last 3 seconds together. No pick, no prize',
      'ครบเวลาแล้วเฉลยเอง ชวนนับ 3 2 1 พร้อมกัน ใครไม่เลือกหมดสิทธิ์',
    ],
    minority_say_reveal: ['{0} stays in! {1} left for {2} prizes', '{0} ได้ไปต่อ! เหลือ {1} คน ของ {2} ชิ้น'],
    minority_say_allWin: ['{0} all win a prize!', '{0} ได้รางวัลทุกคน!'],
    minority_say_spare: [
      '{0} all win a prize! {1} more to give, drawn next from {2}',
      '{0} ได้รางวัลทุกคน! เหลืออีก {1} ชิ้น สุ่มให้ฝั่ง {2} ต่อ',
    ],
    minority_tip_reveal: ['Say it after the phones finish counting', 'รอมือถือนับจบก่อน ค่อยพูด'],
    minority_say_cut: ['Still lit? Hold your phone up!', 'ใครจอยังสว่าง ชูมือถือขึ้นเลย!'],
    minority_tip_cut: ['The gold phones in the room go dark one by one', 'จอสีทองในห้องจะดับทีละเครื่อง'],
    minority_coach_goal: ['Pick the side you think fewer people will pick', 'เลือกฝั่งที่คิดว่าคนจะเลือกน้อยกว่า'],
    minority_coach_goalMore: [
      'The smaller side stays in. We ask again until few enough are left for {0} prizes.',
      'ฝั่งที่คนน้อยกว่าได้ไปต่อ ถามซ้ำจนเหลือคนพอดีกับของ {0} ชิ้น',
    ],
    minority_coach_noPickIsOut: [
      'No pick when the time is up means you give up the round.',
      'ครบเวลาแล้วยังไม่เลือก ถือว่าสละสิทธิ์',
    ],
    minority_coach_timeDecides: ['You can still change until the time is up.', 'เปลี่ยนใจได้จนกว่าจะหมดเวลา'],
    minority_coach_youAreIn: ['You are still in!', 'คุณได้ไปต่อ!'],
    minority_coach_youAreOut: ['Sorry, you are out', 'เสียใจด้วย คุณ\u2060ตก\u2060รอบ'],
    minority_coach_peopleLeft: ['{0} people left for {1} prizes.', 'เหลือ {0} คน ของ {1} ชิ้น'],
    minority_coach_startLightsOut: ['Lights out', 'ดับไฟ'],
    minority_coach_lightsGoOut: ['Lights out, one by one', 'กำลังดับไฟทีละคน'],
    minority_coach_lightsGoOutMore: ['The last {0} still lit win.', '{0} คนสุดท้ายที่ไฟยังติดได้ของรางวัล'],
    minority_coach_yourLightIsOn: ['Your light is still on!', 'ไฟของคุณยังติดอยู่!'],
    minority_coach_yourLightWentOut: ['Sorry, your light went out', 'เสียใจด้วย ไฟของคุณดับแล้ว'],
    minority_coach_lastOnesWin: ['These {0} win.', '{0} คนนี้คือผู้ชนะ'],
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
