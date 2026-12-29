/* All words, in English and Thai. */
(function (root) {
  'use strict';
  const W = {
    title: ['Lucky draw', 'ลัคกี้ดรอว์'], here: ['here tonight', 'คนในงาน'], prizesN: ['{0} prizes', 'ของรางวัล {0} ชิ้น'],
    round: ['Round {0} of {1}', 'รอบ {0} จาก {1}'], paused: ['Paused', 'พักก่อน'], stillIn: ['still in', 'คนยังอยู่'], prizesTonight: ['This round', 'ของรอบนี้'], bigRound: ['The big ones', 'รางวัลใหญ่'],
    minority: ['Odd ones in', 'เสียงข้างน้อยรอด'], balloon: ['Hold on', 'ลูกโป่งใกล้แตก'], doors: ['Pick a door', 'เลือกประตู'],
    minorityHow: ['Pick a side. The smaller side stays in.', 'เลือกหนึ่งฝั่ง ฝั่งที่คนน้อยกว่าได้ไปต่อ'],
    balloonHow: ['Hold your phone. Let go last, before the pop.', 'กดค้างไว้ ปล่อยช้าสุดก่อนแตกคือชนะ'],
    doorsHow: ['Four doors. Only one stays open.', 'มีสี่บาน แต่เปิดค้างไว้แค่บานเดียว'],
    askMinority: ['Which side will be smaller?', 'ฝั่งไหนคนจะน้อยกว่า?'], answered: ['{0} of {1} have picked', 'เลือกแล้ว {0} จาก {1} คน'],
    locked: ['Locked in', 'ล็อกแล้ว'], stays: ['stays in', 'ได้ไปต่อ'], out: ['out', 'ตกรอบ'], tie: ['A tie! The board flipped a coin.', 'เท่ากัน! ระบบโยนเหรียญให้'], allSame: ['Everyone agreed. Nobody is out!', 'คิดเหมือนกันหมด ไม่มีใครตกรอบ!'],
    pickDoor: ['Pick a door', 'เลือกประตูเลย'], fewer: ['Fewer people, better odds', 'คนน้อยกว่า โอกาสมากกว่า'], whichShuts: ['Which one shuts next?', 'บานไหนจะปิดต่อ?'], lastOpen: ['Door {0} is the last one open', 'ประตู {0} คือบานสุดท้าย'], lightsOut: ['Lights out', 'ไฟดับทีละคน'], theseWin: ['These {0} win', '{0} คนนี้ได้รางวัล'],
    getReady: ['Hold your phone now', 'กดค้างที่มือถือเลย'], holding: ['still holding', 'คนยังกดอยู่'], leadNow: ['If it pops now, they win', 'ถ้าแตกตอนนี้ คนเหล่านี้ชนะ'], nobodyYet: ['Nobody has let go yet', 'ยังไม่มีใครปล่อย'], pop: ['Pop!', 'โป๊ะ!'], caught: ['{0} were still holding', '{0} คนยังไม่ปล่อย'], flew: ['Everyone let go. It got away!', 'ปล่อยกันหมด ลูกโป่งลอยหนีไปแล้ว!'],
    winners: ['Winners', 'ผู้โชคดี'], unopened: ['What did they get?', 'ได้อะไรกันนะ?'], keepOrRisk: ['Keep it, or risk it?', 'รับเลย หรือ เสี่ยงต่อ?'], keeping: ['Keeps it', 'รับเลย'], risking: ['Risks it!', 'ขอเสี่ยงต่อ!'], thinking: ['Thinking', 'กำลังคิด'], lucky: ['Lucky extra', 'ส้มหล่น'], tookOver: ['Got {0}’s prize', 'ได้ของต่อจาก {0}'], allWinners: ['Everyone who won', 'ผู้โชคดีทั้งหมด'],
    // phone
    waitStart: ['You’re in. Watch the big screen.', 'พร้อมแล้ว รอดูจอใหญ่ได้เลย'], notHere: ['Check in at the desk first', 'ลงทะเบียนที่ซุ้มก่อนนะ'], youWon: ['You won', 'คุณได้'], collect: ['Collect it at the prize table', 'รับของได้ที่โต๊ะของรางวัล'], outNow: ['Out this round', 'รอบนี้ตกแล้ว'], backNext: ['You’re back in next round', 'รอบหน้าลุ้นใหม่ได้'], outEnd: ['No prize tonight. Thanks for playing!', 'คืนนี้ยังไม่ได้ ขอบคุณที่มาเล่นด้วยกัน'],
    youPicked: ['You picked', 'คุณเลือก'], change: ['You can still change', 'ยังเปลี่ยนใจได้'], lookUp: ['Look at the big screen', 'ดูจอใหญ่เลย'], boardPicked: ['The board picked for you', 'ระบบเลือกให้คุณ'], stillThere: ['You’re still in!', 'คุณยังอยู่!'], holdMe: ['Press and hold', 'กดค้างไว้'], holdingMe: ['Keep holding', 'กดค้างไว้ต่อ'], dontLet: ['Let go before it pops', 'ปล่อยก่อนลูกโป่งแตก'], letGoAt: ['You let go', 'คุณปล่อยแล้ว'], inLead: ['You’re winning right now', 'ตอนนี้คุณยังชนะอยู่'], passed: ['Others held longer', 'มีคนใจแข็งกว่า'], popped: ['Pop! You held too long', 'โป๊ะ! ปล่อยช้าไป'], boardPlays: ['The board is playing for you', 'ระบบเล่นแทนคุณอยู่'],
    youWin: ['You win!', 'คุณชนะ!'], boxOpens: ['Your prize opens on the big screen', 'รอเปิดของบนจอใหญ่'], keep: ['Keep it', 'รับเลย'], risk: ['Give it back and play on', 'คืนของ แล้วลุ้นต่อ'], riskNote: ['Bigger prizes are coming, but no promises.', 'รางวัลใหญ่ขึ้น แต่ไม่รับประกันว่าจะได้'], riskedMe: ['Prize given back. Good luck!', 'คืนของแล้ว ขอให้โชคดี!'], door: ['Door {0}', 'ประตู {0}'],
    // host
    bigScreen: ['Big screen', 'จอใหญ่'], full: ['Full screen', 'เต็มจอ'], phoneOf: ['Phone of', 'มือถือของ'], host: ['Host', 'พิธีกร'], phoneTab: ['Phone', 'มือถือ'], demo: ['Trial with made-up guests', 'ตัวลองเล่น แขกจำลอง'], over: ['Start over', 'เริ่มใหม่'], sure: ['Erase and restart?', 'ล้างแล้วเริ่มใหม่?'], sound: ['Sound', 'เสียง'],
    do_round: ['Start round {0}', 'เริ่มรอบ {0}'], do_pick: ['Open the question', 'เปิดคำถาม'], do_pickDoors: ['Open the doors', 'เปิดให้เลือกประตู'], do_ready: ['Bring the balloon', 'เริ่มลูกโป่ง'], do_lock: ['Lock now', 'ล็อกเลย'], do_reveal: ['Show the sides', 'เฉลย'], do_again: ['Next question', 'คำถามต่อไป'], do_close: ['Shut a door', 'ปิดประตู'], do_cut: ['Lights out', 'เริ่มดับไฟ'], do_blow: ['Blow now', 'เป่าเลย'], do_winners: ['Show the winners', 'ประกาศผู้ชนะ'], do_open: ['Open a prize', 'เปิดของรางวัล'], do_offer: ['Ask: keep or risk?', 'ถาม: รับหรือเสี่ยง?'], do_settle: ['Settle the round', 'สรุปรอบนี้'], do_end: ['Finish', 'จบเกม'], do_wait: ['Wait for it', 'รอลุ้น'], do_done: ['All done', 'จบแล้ว'],
    pause: ['Pause', 'พัก'], resume: ['Resume', 'เล่นต่อ'], more: ['+10 seconds', '+10 วินาที'], s_here: ['Checked in', 'มาแล้ว'], s_phone: ['Phones online', 'มือถือออนไลน์'], s_acted: ['Have played', 'เล่นแล้ว'], s_in: ['Still in', 'ยังลุ้นอยู่'], s_prizes: ['Prizes left', 'ของเหลือ'],
    guests: ['Guests', 'แขก'], prizes: ['Prizes', 'ของรางวัล'], history: ['History', 'บันทึก'], find: ['Find a guest', 'ค้นหาชื่อ'], addGuest: ['Add', 'เพิ่ม'], newName: ['New guest’s name', 'ชื่อแขกใหม่'], riskOn: ['Offer keep or risk', 'ให้เลือกรับหรือเสี่ยง'],
    p_on: ['Online', 'ออนไลน์'], p_off: ['Lost signal', 'หลุด'], p_none: ['No phone', 'ไม่มีมือถือ'], st_absent: ['Not here yet', 'ยังไม่มา'], st_wait: ['Waiting', 'รอเริ่ม'], st_todo: ['Not yet', 'ยังไม่เล่น'], st_done: ['Played', 'เล่นแล้ว'], st_out: ['Out', 'ตกรอบ'], st_in: ['Still in', 'ยังอยู่'], st_win: ['Winner', 'ชนะ'],
    checkIn: ['Check in', 'ลงทะเบียน'], undoIn: ['Not here', 'ไม่อยู่'], playFor: ['Play for them', 'เล่นแทน'], redraw: ['Absent: draw again', 'ไม่อยู่: สุ่มใหม่'], got: ['Collected', 'รับแล้ว'], nobody: ['Nobody yet', 'ยังไม่มี'],
    l_round: ['Round {0} opened with {1} guests', 'เปิดรอบ {0} มี {1} คน'], l_locked: ['Locked. The board picked for {0}', 'ล็อกแล้ว ระบบเลือกแทน {0} คน'], l_blow: ['Balloon started. The board plays for {0}', 'เริ่มลูกโป่ง ระบบเล่นแทน {0} คน'], l_popped: ['Balloon ended at {0} s with {1} holding', 'ลูกโป่งจบที่ {0} วินาที เหลือกดอยู่ {1} คน'], l_winners: ['{0} winners', 'ผู้ชนะ {0} คน'], l_risked: ['{0} risked it, {1} got the prize', '{0} ขอเสี่ยงต่อ {1} ได้ของแทน'], l_redraw: ['{0} was absent, drew {1}', '{0} ไม่อยู่ สุ่มได้ {1}'], l_added: ['{0} added', 'เพิ่ม {0}'], l_arrived: ['{0} checked in', '{0} มาแล้ว'], l_left: ['{0} marked not here', '{0} ไม่อยู่'],
  };
  const QUESTIONS = [
    [['The sea', 'ทะเล'], ['The mountains', 'ภูเขา']],
    [['Fried chicken', 'ไก่ทอด'], ['Papaya salad', 'ส้มตำ']],
    [['Cats', 'แมว'], ['Dogs', 'หมา']],
    [['Monday 8 am meeting', 'ประชุมจันทร์แปดโมง'], ['Friday 5 pm meeting', 'ประชุมศุกร์ห้าโมงเย็น']],
    [['Read, no reply', 'อ่านไม่ตอบ'], ['Reply without reading', 'ตอบไม่อ่าน']],
    [['Coffee', 'กาแฟ'], ['Bubble tea', 'ชานมไข่มุก']],
    [['Early to bed', 'นอนเร็ว'], ['One more episode', 'ขออีกตอน']],
    [['Durian', 'ทุเรียน'], ['Anything but durian', 'อะไรก็ได้ที่ไม่ใช่ทุเรียน']],
    [['Sing karaoke', 'ร้องคาราโอเกะ'], ['Dance on stage', 'เต้นบนเวที']],
    [['Window seat', 'ริมหน้าต่าง'], ['Aisle seat', 'ริมทางเดิน']],
  ];
  const i = () => (T.lang === 'th' ? 1 : 0);
  const T = {
    lang: 'en', words: W, questions: QUESTIONS,
    t: (k, ...a) => W[k][i()].replace(/\{(\d)\}/g, (_, n) => a[n]),
    two: (s) => { const p = String(s).split('|'); return p[i()] || p[0]; },     // a prize may be written "Mug|แก้วน้ำ"
    option: (q, side) => QUESTIONS[q][side][i()],
  };
  root.Text = T;
})(globalThis);
