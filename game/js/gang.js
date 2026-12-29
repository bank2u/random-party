/* The rest of the gang: food, animals and party things. Rules for drawing them: CAST.md */
{
  const { C, INK } = Cast;
  const line = (d, w, c) => `<path d="${d}" fill="none" stroke="${c || INK}" stroke-width="${w || 6}" stroke-linecap="round" stroke-linejoin="round"/>`;
  Cast.add({
    id: 'tuktuk', name: ['Tuk-tuk', 'ตุ๊กตุ๊ก'],
    parts: [
      { d: 'M36 178 Q50 172 66 178 Q71 194 65 209 Q50 216 38 209 Q32 194 36 178Z M176 177 Q192 171 206 177 Q211 193 204 208 Q190 215 178 208 Q171 193 176 177Z', fill: C.bark, dots: false },
      { d: 'M34 146 Q40 130 62 132 Q120 126 180 130 Q202 128 209 146 Q214 168 207 186 Q180 196 120 193 Q62 197 35 188 Q28 166 34 146Z', fill: C.sky },
      { d: 'M56 38 Q120 30 184 36 Q183 90 192 136 Q190 148 174 152 Q158 158 152 172 Q138 185 121 185 Q102 185 90 173 Q84 158 66 153 Q50 148 49 138 Q60 90 56 38Z', fill: C.sky, dots: false },
      { d: 'M44 50 Q28 51 30 40 Q34 14 72 11 Q122 4 172 10 Q208 13 213 37 Q213 49 197 49 Q120 38 44 50Z', fill: C.gold, dots: false },
      { d: 'M104 179 Q120 172 138 178 Q147 198 138 214 Q122 220 105 215 Q95 198 104 179Z', fill: C.bark, dots: false },
    ],
    detailAfter: 3,
    detail: `<path d="M69 58 Q120 50 172 57 Q172 98 179 129 Q120 138 62 131 Q70 98 69 58Z" fill="#d6eef7" stroke="${INK}" stroke-width="6" stroke-linejoin="round"/>`
      + line('M80 145 Q104 140 121 150 Q140 140 164 143', 7) + line('M77 146 l9 -2 M157 142 l9 1', 9, C.gold)
      + `<circle cx="121" cy="161" r="12" fill="${C.cream}" stroke="${INK}" stroke-width="6"/>`
      + `<ellipse cx="51" cy="167" rx="9" ry="8" fill="${C.coral}"/><ellipse cx="191" cy="166" rx="9" ry="8" fill="${C.coral}"/>`,
    face: { x: 121, y: 87, s: 0.9 }, arms: [[52, 141], [193, 139]], legs: [[82, 188], [160, 188]],
    front: line('M114 194 l6 4 l7 -5 M114 206 l6 4 l7 -5', 5),
  });
}

{
  const { C, INK } = Cast;
  const line = (d) => `<path d="${d}" fill="none" stroke="${INK}" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>`;
  Cast.add({
    id: 'mango', name: ['Mango', 'มะม่วง'],
    parts: [
      { d: 'M126 54 Q132 36 120 22 Q129 10 143 16 Q143 34 149 54Z', fill: C.brown, dots: false },
      { d: 'M145 46 Q146 22 172 17 Q196 14 206 27 Q212 35 202 44 Q186 60 165 58 Q148 58 145 46Z', fill: C.leaf, dots: false },
      { d: 'M136 43 C178 38 204 78 196 124 C190 176 156 214 106 215 C76 216 48 208 34 191 Q27 179 40 180 C56 183 67 178 67 162 C68 146 56 132 60 106 C65 68 98 46 136 43Z', fill: C.gold },
    ],
    detail: line('M100 70 l1 1 M119 60 l1 1 M84 84 l1 1 M92 198 l1 1 M114 192 l1 1 M135 197 l1 1 M158 66 l1 1'),
    face: { x: 127, y: 122, s: 1 }, arms: [[70, 136], [184, 144]], legs: [[102, 206], [144, 200]],
  });
}

{ const { C, INK } = Cast, skin = '#aaa3cf'; Cast.add({
  id: 'elephant', name: ['Elephant', 'ช้าง'],
  parts: [
    { d: 'M121 25 Q138 11 156 25 Q176 44 175 84 Q170 112 172 134 C190 170 180 206 154 212 Q120 220 88 212 C56 204 52 170 70 136 Q72 116 66 86 Q64 44 84 26 Q106 13 121 25Z', fill: skin },
    { d: 'M78 48 Q56 22 37 36 Q26 56 29 88 Q28 126 46 146 Q60 156 70 140 Q74 118 77 100 Q68 74 78 48Z', fill: skin, dots: false },
    { d: 'M164 46 Q182 18 203 30 Q216 50 213 84 Q214 122 199 143 Q184 154 174 138 Q170 116 164 98 Q174 72 164 46Z', fill: skin },
  ],
  detail: `<path d="M63 60 Q50 46 42 56 Q38 74 41 94 Q42 118 52 130 Q62 122 64 102 Q56 80 63 60Z" fill="${C.pink}"/><path d="M180 58 Q192 40 200 51 Q204 70 201 90 Q200 114 191 127 Q180 120 178 100 Q186 78 180 58Z" fill="${C.pink}"/>`,
  face: { x: 121, y: 78, s: 0.9 }, arms: [[64, 166], [178, 160]], legs: [[98, 206], [142, 206]], mouth: false,
  front: `<g stroke="${INK}" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"><path d="M108 116 Q102 134 82 131 Q75 146 91 151 Q110 152 118 136Z M134 116 Q142 131 160 127 Q168 140 154 147 Q136 150 126 136Z" fill="${C.white}"/>`
    + `<path d="M103 112 Q107 99 121 95 Q135 97 141 108 Q145 130 140 150 Q139 167 150 166 Q158 163 155 150 Q166 140 178 149 Q186 181 158 192 Q121 198 107 167 Q98 138 103 112Z" fill="${skin}"/>`
    + `<path d="M112 122 Q120 126 129 123 M111 141 Q119 145 127 142 M116 162 Q123 162 129 157" fill="none" stroke-width="6"/></g>`,
}); }

{ const { C, INK } = Cast; Cast.add({
  id: 'sushi', name: ['Salmon sushi', 'ซูชิแซลมอน'],
  parts: [
    { d: 'M54 88 Q42 98 47 112 Q36 124 43 138 Q34 152 42 164 Q36 181 48 189 Q50 205 66 204 Q76 216 90 209 Q104 218 118 210 Q134 218 147 209 Q160 215 170 205 Q186 205 189 191 Q201 183 196 168 Q204 154 196 142 Q203 126 194 114 Q198 98 186 86Z', fill: C.white },
    { d: 'M31 116 Q26 82 42 62 Q64 33 112 32 Q164 24 193 48 Q215 68 213 112 Q211 127 198 124 Q190 102 166 99 Q120 88 78 98 Q56 104 50 123 Q36 132 31 116Z', fill: '#ff8450', dots: false },
    { d: 'M156 33 Q168 26 181 35 Q191 66 189 104 Q192 160 183 203 Q170 217 157 206 Q164 160 161 104 Q162 64 156 33Z', fill: INK, dots: false },
  ],
  detail: `<g fill="${C.cream}"><path d="M42 86 Q50 70 58 62 Q58 84 45 109 Q37 111 37 100Z"/><path d="M71 51 Q79 45 90 43 Q92 69 77 91 Q70 94 65 94 Q77 73 71 51Z"/><path d="M106 39 Q116 37 126 37 Q127 65 115 87 Q106 89 101 88 Q111 66 106 39Z"/><path d="M139 36 Q146 34 150 35 Q160 64 151 90 Q143 91 137 89 Q145 64 139 36Z"/><path d="M196 62 Q204 76 206 104 Q204 112 200 108 Q199 82 196 62Z"/></g>`
    + `<path d="M58 187 q5 5 11 4 M86 197 q6 1 10 -4 M114 199 q5 3 11 1 M138 193 q5 1 8 -4" fill="none" stroke="${INK}" stroke-width="6" stroke-linecap="round"/>`
    + `<path d="M172 52 l3 12 M174 92 l0 12 M177 128 l-1 13 M171 166 l-1 12" fill="none" stroke="${C.leaf}" stroke-width="6" stroke-linecap="round"/>`,
  face: { x: 102, y: 137, s: 0.95 }, arms: [[48, 158], [192, 154]], legs: [[100, 204], [143, 204]],
}); }

{
  const { C, INK } = Cast;
  Cast.add({
    id: 'disco', name: ['Disco ball', 'ลูกบอลดิสโก้'],
    parts: [
      { d: 'M112 38 Q115 24 112 9 Q121 5 130 9 Q128 24 131 38Z', fill: C.white, dots: false },
      { d: 'M90 60 Q86 36 98 31 Q122 26 146 31 Q158 36 153 60Z', fill: C.lilac, dots: false },
      { d: 'M118 44 Q166 40 192 80 Q214 122 194 166 Q170 212 122 213 Q74 214 48 170 Q26 126 46 84 Q70 46 118 44Z', fill: '#c3c9de' },
    ],
    detail: ''
    + `<path d="M107 55 Q111 55 116 56 Q112 65 109 79 Q98 79 89 77 Q97 63 107 55Z M55 100 Q63 104 76 107 Q72 122 71 138 Q56 135 47 131 Q48 115 55 100Z M104 174 Q121 175 138 174 Q137 189 134 199 Q121 200 108 199 Q105 189 104 174Z M171 138 Q186 135 195 131 Q196 148 191 164 Q183 168 169 171 Q172 156 171 138Z" fill="${C.pink}"/>`
    + `<path d="M133 79 Q144 79 153 77 Q161 90 166 107 Q153 109 137 110 Q136 93 133 79Z M47 131 Q56 135 71 138 Q70 156 73 171 Q59 168 51 164 Q46 148 47 131Z M169 171 Q183 168 191 164 Q186 180 175 191 Q169 194 158 196 Q165 186 169 171Z M84 196 Q95 198 108 199 Q110 207 113 210 Q105 210 99 209 Q90 205 84 196Z" fill="${C.sky}"/>`
    + `<path d="M73 72 Q79 75 89 77 Q81 90 76 107 Q63 104 55 100 Q62 85 73 72Z M166 107 Q179 104 187 100 Q194 115 195 131 Q186 135 171 138 Q170 122 166 107Z M51 164 Q59 168 73 171 Q77 186 84 196 Q73 194 67 191 Q56 180 51 164Z M134 199 Q147 198 158 196 Q152 205 143 209 Q137 210 129 210 Q132 207 134 199Z" fill="${C.gold}"/>`
    + `<path d="M109 79 Q121 80 133 79 Q136 93 137 110 Q121 111 105 110 Q106 93 109 79Z M126 56 Q131 55 135 55 Q145 63 153 77 Q144 79 133 79 Q130 65 126 56Z M73 171 Q87 173 104 174 Q105 189 108 199 Q95 198 84 196 Q77 186 73 171Z M108 199 Q121 200 134 199 Q132 207 129 210 Q121 211 113 210 Q110 207 108 199Z M187 100 Q195 97 196 92 Q203 107 204 122 Q203 127 195 131 Q194 115 187 100Z M38 122 Q39 127 47 131 Q46 148 51 164 Q43 160 42 156 Q36 140 38 122Z" fill="${C.white}"/>`
    + `<path d="M98 50 Q99 54 111 55 Q123 57 135 55 Q144 53 144 50 M67 66 Q69 74 97 78 Q126 82 153 77 Q173 73 175 66 M46 92 Q49 103 88 108 Q128 113 165 107 Q194 101 196 92 M37 122 Q40 132 71 138 M171 138 Q202 132 205 122 M42 155 Q45 167 86 173 Q129 178 168 171 Q198 165 200 155 M60 184 Q62 193 94 198 Q127 201 157 196 Q181 192 182 184 M84 201 Q86 207 105 209 Q125 212 143 209 Q157 206 158 201 M101 53 Q54 76 47 131 M47 131 Q45 185 88 205 M107 55 Q75 83 71 138 M71 138 Q69 193 99 209 M116 56 Q108 75 105 110 M104 174 Q106 203 113 210 M126 56 Q134 75 137 110 M138 174 Q136 203 129 210 M135 55 Q167 83 171 138 M171 138 Q173 193 143 209 M141 53 Q188 76 195 131 M195 131 Q197 185 154 205" fill="none" stroke="${INK}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>`,
    face: { x: 121, y: 120, s: 0.88 }, arms: [[46, 150], [196, 148]], legs: [[100, 206], [143, 206]],
  });
}

{ const { C, INK } = Cast, coat = '#e0a04f'; Cast.add({
  id: 'dog', name: ['Dog', 'หมา'],
  parts: [
    { d: 'M104 208 Q56 212 38 184 Q22 150 42 130 Q64 114 80 134 Q88 156 70 166 Q56 168 54 156 Q58 148 65 151 Q66 142 57 145 Q48 156 60 174 Q76 184 104 176Z', fill: coat, dots: false },
    { d: 'M82 78 Q66 46 72 20 Q80 11 94 19 Q114 32 122 50Z', fill: coat, dots: false },
    { d: 'M128 39 C160 35 182 56 184 88 C186 112 178 126 186 146 C198 176 188 206 162 212 Q128 219 98 212 C68 204 66 176 78 148 Q84 130 74 112 C64 78 84 41 128 39Z', fill: coat },
    { d: 'M146 43 Q170 22 195 38 Q216 60 212 98 Q206 119 191 112 Q180 102 177 82 Q168 62 146 43Z', fill: C.brown },
  ],
  detail: `<path d="M84 55 Q76 38 81 26 Q92 28 103 42 Q92 46 84 55Z" fill="${C.brown}"/><path d="M110 50 Q134 58 133 84 Q128 110 104 115 Q82 112 80 86 Q82 58 110 50Z" fill="${C.brown}"/><path d="M130 167 Q160 167 162 190 Q160 207 131 208 Q102 207 100 190 Q102 168 130 167Z" fill="${C.cream}"/>`,
  face: { x: 130, y: 78, s: 1 }, mouth: false, arms: [[78, 158], [186, 154]], legs: [[110, 206], [152, 206]],
  front: `<g stroke="${INK}" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"><path d="M112 101 Q131 91 151 100 Q160 112 168 126 Q172 146 156 154 Q144 160 131 155 Q116 161 103 154 Q88 145 93 126 Q101 112 112 101Z" fill="${C.cream}"/><path d="M113 104 Q131 94 150 103 Q154 116 133 124 Q111 118 113 104Z" fill="${INK}" stroke="none"/><path d="M132 122 L131 135 M110 134 Q122 146 131 135 Q142 146 153 132" fill="none" stroke-width="6"/></g>`,
}); }

{ const { C, INK } = Cast; Cast.add({
  id: 'chilli', name: ['Chilli', 'พริก'],
  parts: [
    { d: 'M100 62 Q104 42 78 36 Q68 28 78 19 Q126 16 129 62Z', fill: C.leaf, dots: false },
    { d: 'M58 74 Q78 58 113 59 Q152 57 169 76 C181 100 172 126 164 146 C158 172 184 184 206 178 Q217 180 210 190 C196 211 170 218 140 215 C94 213 60 186 51 138 C46 110 46 88 58 74Z', fill: C.red },
    { d: 'M52 90 Q44 82 54 69 Q76 50 113 51 Q152 49 173 68 Q183 82 175 89 Q162 90 151 77 Q147 95 136 95 Q125 93 116 79 Q109 97 97 97 Q85 94 80 79 Q66 92 52 90Z', fill: C.leaf, dots: false },
  ],
  detailAfter: 1,
  detail: `<path d="M76 176 Q85 190 100 197 M158 200 Q169 202 180 199" fill="none" stroke="${INK}" stroke-width="6" stroke-linecap="round"/>`,
  face: { x: 111, y: 128, s: 0.95 }, arms: [[56, 146], [166, 134]], legs: [[102, 204], [142, 208]],
}); }

{ const { C, INK } = Cast, film = '#dcf0f7'; Cast.add({
  id: 'teabag', name: ['Iced tea in a bag', 'ชาเย็นถุง'],
  parts: [
    { d: 'M112 70 Q134 42 152 10 Q163 5 172 15 Q156 50 132 80Z', fill: C.pink, dots: false },
    { d: 'M108 76 Q100 62 84 56 Q82 47 93 45 Q98 35 108 41 Q116 33 124 41 Q134 35 139 45 Q150 45 150 54 Q138 62 132 76Z', fill: film, dots: false },
    { d: 'M106 82 Q100 90 82 95 Q48 108 41 146 Q32 180 56 201 Q78 217 120 216 Q160 217 184 202 Q207 182 200 146 Q190 106 158 94 Q140 90 134 82Z', fill: film, dots: false },
    { d: 'M49 122 Q86 114 120 121 Q154 128 191 120 Q197 132 200 146 Q207 182 184 202 Q160 217 120 216 Q78 217 56 201 Q32 180 41 146 Q44 132 49 122Z', fill: C.orange },
    { d: 'M102 70 Q120 76 139 69 Q145 73 141 78 Q145 82 140 87 Q141 93 135 95 Q120 99 104 95 Q98 92 101 87 Q96 82 100 78 Q97 73 102 70Z', fill: C.red, dots: false },
  ],
  detail: `<path d="M103 80 Q120 84 138 78 M103 88 Q120 92 137 87" fill="none" stroke="${INK}" stroke-width="5" stroke-linecap="round"/>`
    + `<path d="M94 100 Q82 104 74 113 M147 99 Q160 103 168 112 M108 48 Q112 55 114 63 M129 48 Q127 55 125 63" fill="none" stroke="${INK}" stroke-width="5" stroke-linecap="round"/>`
    + `<g fill="${C.white}" stroke="${INK}" stroke-width="6" stroke-linejoin="round"><path d="M80 114 Q92 112 102 107 Q108 118 111 128 Q99 133 88 134 Q84 124 80 114Z"/><path d="M134 109 Q147 112 159 110 Q160 121 157 132 Q144 133 131 130 Q132 119 134 109Z"/></g>`,
  face: { x: 120, y: 160, s: 0.88 }, arms: [[45, 168], [194, 166]], legs: [[100, 209], [143, 209]],
}); }

{
  const { C, INK } = Cast;
  const line = (d) => `<path d="${d}" fill="none" stroke="${INK}" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>`;
  Cast.add({
    id: 'gift', name: ['Gift box', 'กล่องของขวัญ'],
    parts: [
      { d: 'M46 104 Q120 112 197 100 Q194 142 200 182 Q203 209 180 212 Q124 220 68 214 Q44 212 44 188 Q50 146 46 104Z', fill: C.mint },
      { d: 'M42 86 Q118 90 198 80 Q212 80 211 95 Q213 112 199 115 Q122 124 46 119 Q32 118 32 103 Q30 88 42 86Z', fill: C.mint, dots: false },
      { d: 'M88 78 Q70 80 60 92 Q46 108 34 94 Q24 66 36 40 Q46 16 70 25 Q92 40 98 64Z', fill: C.coral, dots: false },
      { d: 'M100 62 Q106 26 138 12 Q170 6 184 36 Q194 62 198 88 Q188 102 174 90 Q154 76 104 82Z', fill: C.coral },
      { d: 'M80 58 Q94 47 109 55 Q119 68 111 83 Q97 93 81 85 Q71 72 80 58Z', fill: C.coral, dots: false },
    ],
    detail: `<path d="M60 122 Q72 124 88 123 Q86 166 90 211 Q76 212 62 210 Q64 166 60 122Z M79 91 Q94 97 108 89 Q105 104 106 115 Q92 117 78 115 Q76 102 79 91Z" fill="${C.coral}"/>` + line('M60 124 Q64 166 61 209 M88 124 Q86 166 90 210') + line('M74 62 Q62 50 52 54 M120 60 Q134 43 150 45 M122 70 Q140 61 156 66'),
    face: { x: 141, y: 145, s: 0.88 }, arms: [[50, 158], [192, 156]], legs: [[100, 208], [144, 208]],
  });
}

{ const { C, INK } = Cast; Cast.add({
  id: 'egg', name: ['Fried egg', 'ไข่ดาว'],
  parts: [
    { d: 'M82 34 Q90 21 103 28 Q114 14 128 26 Q142 17 151 32 Q166 31 168 47 Q184 49 182 65 Q193 74 184 87 Q192 97 188 108 Q203 110 201 125 Q211 137 199 148 Q203 164 187 168 Q184 182 169 179 Q168 192 160 194 Q157 214 140 210 Q129 222 117 211 Q103 217 96 203 Q89 194 81 196 Q67 202 59 190 Q43 192 41 176 Q28 170 35 155 Q26 143 38 132 Q35 118 46 112 Q40 100 48 91 Q37 82 46 70 Q43 54 58 53 Q62 36 82 34Z', fill: C.brown },
    { d: 'M116 50 C154 42 182 66 180 98 C182 130 152 155 119 151 C84 154 59 130 62 98 C60 70 86 50 116 50Z', fill: C.gold },
  ],
  detailAfter: 0,
  detail: `<path d="M86 40 Q120 28 148 41 Q174 52 175 82 Q176 104 188 119 Q198 140 184 156 Q168 164 158 184 Q144 206 121 203 Q106 200 96 189 Q80 188 64 182 Q42 174 42 152 Q45 134 54 118 Q57 100 52 84 Q52 48 86 40Z" fill="${C.white}"/>`
    + `<ellipse cx="64" cy="158" rx="8" ry="6" fill="${C.brown}"/><ellipse cx="82" cy="172" rx="5" ry="5" fill="${C.brown}"/><ellipse cx="178" cy="142" rx="6" ry="7" fill="${C.brown}"/><ellipse cx="142" cy="178" rx="7" ry="6" fill="${C.brown}"/>`,
  face: { x: 122, y: 92, s: 0.95 }, arms: [[46, 142], [188, 134]], legs: [[102, 200], [144, 200]],
}); }

{ const { C, INK } = Cast, hide = '#6a6078'; Cast.add({
  id: 'hippo', name: ['Pygmy hippo', 'ฮิปโปแคระ'],
  parts: [
    { d: 'M78 60 Q58 52 60 38 Q68 26 82 32 Q94 40 98 52Z', fill: hide, dots: false },
    { d: 'M146 50 Q150 34 163 29 Q178 28 180 42 Q178 54 164 60Z', fill: hide, dots: false },
    { d: 'M118 38 Q154 34 168 60 Q174 80 186 94 Q206 114 199 138 Q194 150 200 164 C206 194 184 210 156 213 Q120 219 84 213 C52 208 36 190 41 164 Q47 150 42 138 Q35 112 55 94 Q66 80 70 60 Q84 38 118 38Z', fill: hide },
  ],
  detail: `<path d="M71 47 q0 -6 7 -6 M168 44 q0 -6 -6 -5" fill="none" stroke="${C.pink}" stroke-width="8" stroke-linecap="round"/><path d="M57 190 q6 9 16 12 M185 188 q-5 9 -14 13 M103 202 q17 5 34 -1" fill="none" stroke="${INK}" stroke-width="6" stroke-linecap="round"/>`,
  face: { x: 120, y: 75, s: 0.98 }, arms: [[46, 168], [196, 166]], legs: [[98, 207], [144, 207]], mouth: false,
  front: `<g stroke="${INK}" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"><path d="M66 120 Q70 99 92 100 Q106 106 120 106 Q136 106 148 99 Q170 97 176 118 Q198 132 190 158 Q176 182 120 181 Q64 183 51 160 Q45 134 66 120Z" fill="${C.pink}"/><path d="M87 116 q-3 6 2 9 M155 114 q4 6 -1 9" fill="none" stroke-width="10"/><path d="M84 153 L85 141 Q93 136 100 143 L100 156Z M143 156 L144 142 Q152 136 159 142 L159 152Z" fill="${C.white}" stroke-width="6"/><path d="M66 147 Q94 159 120 156 Q148 159 175 145" fill="none" stroke-width="7"/></g>`,
}); }

{ const { C, INK } = Cast; Cast.add({
  id: 'cone', name: ['Ice cream cone', 'ไอติมโคน'],
  parts: [
    { d: 'M62 116 Q120 108 180 114 Q166 158 140 200 Q132 216 121 217 Q111 216 102 200 Q76 160 62 116Z', fill: '#eba94f' },
    { d: 'M78 48 Q74 30 98 26 Q112 22 110 8 Q134 8 142 24 Q168 26 166 48 Q120 64 78 48Z', fill: C.pink, dots: false },
    { d: 'M72 42 Q120 54 168 40 Q194 52 196 86 Q208 96 200 114 Q192 124 180 120 Q178 138 166 138 Q154 138 152 122 Q142 126 130 131 Q120 136 112 131 Q104 130 102 143 Q100 157 88 155 Q76 153 77 135 Q72 129 68 130 Q58 128 56 118 Q42 118 38 104 Q36 92 45 86 Q48 52 72 42Z', fill: C.pink },
  ],
  detailAfter: 0,
  detail: `<path d="M153 119 Q160 128 166 134 M129 118 Q144 136 158 152 M106 119 Q128 144 150 170 M84 121 Q114 155 141 186 M78 141 Q106 172 131 202 M75 133 Q82 125 86 120 M83 151 Q97 134 111 118 M91 168 Q114 142 134 119 M100 185 Q129 152 158 118 M110 200 Q137 169 164 138" fill="none" stroke="${C.brown}" stroke-width="6" stroke-linecap="round"/>`,
  face: { x: 120, y: 80, s: 0.88 }, arms: [[48, 102], [192, 100]], legs: [[96, 172], [146, 172]],
}); }

{
  const { C, INK } = Cast;
  const line = (d) => `<path d="${d}" fill="none" stroke="${INK}" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>`;
  const tip = (d) => `<path d="${d}Z" fill="${C.leaf}"/>` + line(d);
  Cast.add({
    id: 'dragonfruit', name: ['Dragon fruit', 'แก้วมังกร'],
    parts: [
      { d: 'M88 76 Q86 50 64 40 Q57 32 68 29 Q96 26 108 50 Q106 30 119 17 Q127 11 133 20 Q142 34 137 50 Q148 26 176 27 Q188 30 179 38 Q160 50 158 76 Q182 70 196 50 Q205 41 209 53 Q211 86 184 110 L180 168 Q191 173 202 166 Q212 163 209 174 Q200 200 166 206 L76 206 Q42 204 33 180 Q31 169 42 173 Q52 176 60 170 L55 114 Q32 90 32 60 Q35 48 45 57 Q62 74 88 76Z', fill: C.leaf, dots: false },
      { d: 'M119 54 Q130 63 150 65 Q178 76 186 106 Q193 132 184 160 Q176 188 156 204 Q138 216 116 214 Q90 213 73 196 Q53 178 50 148 Q46 120 58 98 Q70 72 94 65 Q110 63 119 54Z', fill: '#ee3f86' },
    ],
    detail: tip('M66 187 Q80 184 80 173 Q85 168 90 175 Q98 187 92 204') + tip('M106 212 Q118 206 119 192 Q124 186 129 193 Q138 202 136 211') + tip('M150 206 Q146 188 157 175 Q163 170 164 178 Q165 184 173 187'),
    face: { x: 119, y: 118, s: 1 }, arms: [[56, 138], [181, 138]], legs: [[100, 207], [141, 207]],
  });
}

{
  const { C, INK } = Cast;
  const at = (r, t) => { const a = t * Math.PI / 180; return `${(121 + r * 1.12 * Math.cos(a)).toFixed(0)} ${(81 + r * Math.sin(a)).toFixed(0)}`; };
  // four swept blades in one shape, wide enough in the middle for the face; the cage wires run behind them
  const blades = [0, 1, 2, 3].map((i) => { const t = i * 90 - 38; return `${i ? 'L' : 'M'}${at(37, t)} Q${at(58, t - 10)} ${at(66, t + 14)} Q${at(74, t + 48)} ${at(56, t + 66)} Q${at(44, t + 68)} ${at(37, t + 62)}`; }).join(' ') + 'Z';
  const wires = [...Array(16)].map((_, i) => `M${at(46, i * 22.5 + 15)} L${at(74, i * 22.5 + 5)}`).join(' ');
  Cast.add({
    id: 'fan', name: ['Table fan', 'พัดลม'],
    parts: [
      { d: 'M106 150 Q122 146 140 150 Q134 168 142 188 L100 188 Q111 168 106 150Z', fill: C.coral, dots: false },
      { d: 'M86 184 Q120 176 156 183 Q174 187 180 203 Q182 216 168 216 Q120 219 76 217 Q60 216 62 203 Q68 188 86 184Z', fill: C.coral },
      { d: 'M116 7 Q172 4 198 43 Q216 84 196 123 Q170 158 120 157 Q71 158 44 123 Q27 82 46 43 Q70 9 116 7Z', fill: C.white },
    ],
    detail: `<path d="${wires}" fill="none" stroke="${INK}" stroke-width="5" stroke-linecap="round"/>`
      + `<path d="${blades}" fill="${C.sky}" stroke="${INK}" stroke-width="6" stroke-linejoin="round"/>`
      + `<circle cx="96" cy="200" r="7" fill="${C.white}"/><circle cx="121" cy="201" r="7" fill="${C.gold}"/><circle cx="147" cy="200" r="7" fill="${C.white}"/>`,
    face: { x: 121, y: 73, s: 0.84 }, arms: [[46, 112], [196, 110]], legs: [[100, 211], [144, 211]],
  });
}

{ const { C, INK } = Cast; Cast.add({
  id: 'cat', name: ['Siamese cat', 'แมววิเชียรมาศ'],
  parts: [
    { d: 'M150 196 Q190 196 186 160 Q180 126 192 102 Q202 90 213 104 Q210 122 208 136 Q218 174 202 198 Q186 218 150 214Z', fill: C.bark, dots: false },
    { d: 'M62 84 Q48 46 53 20 Q61 12 74 19 Q100 34 114 54Z', fill: C.bark, dots: false },
    { d: 'M126 52 Q144 30 168 15 Q181 10 187 19 Q192 50 178 84Z', fill: C.bark, dots: false },
    { d: 'M120 42 Q156 38 176 66 Q194 96 178 124 Q168 136 174 154 C186 184 176 206 152 212 Q120 218 88 212 C60 206 56 182 66 154 Q72 136 62 124 Q46 96 64 66 Q84 42 120 42Z', fill: C.cream },
  ],
  detail: `<path d="M121 52 Q148 56 168 82 Q172 108 156 130 Q140 148 121 148 Q100 148 86 130 Q68 108 73 82 Q94 56 121 52Z" fill="${C.brown}"/>`,
  face: { x: 121, y: 92, s: 0.98 }, arms: [[64, 158], [176, 154]], legs: [[98, 206], [142, 206]],
  front: `<path d="M113 108 Q121 104 130 107 Q129 115 122 118 Q115 116 113 108Z" fill="${INK}" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>`,
}); }

{ const { C, INK } = Cast; Cast.add({
  id: 'kratip', name: ['Sticky rice basket', 'กระติ๊บ'],
  parts: [
    { d: 'M66 118 Q42 112 39 84 Q38 34 84 14 Q124 2 162 12 Q202 28 203 76 Q202 108 176 118 L176 104 Q190 96 190 76 Q188 36 156 23 Q124 14 90 25 Q52 42 52 84 Q54 100 66 104Z', fill: C.red, dots: false },
    { d: 'M48 192 Q54 186 62 188 L193 201 Q201 208 194 216 Q187 219 179 217 L50 206 Q41 200 48 192ZM194 189 Q188 185 180 187 L49 201 Q41 208 48 216 Q55 219 63 217 L192 204 Q201 198 194 189Z', fill: C.brown, dots: false },
    { d: 'M61 70 Q120 82 181 68 Q177 108 180 148 Q181 176 174 196 Q122 207 70 199 Q62 180 63 148 Q66 108 61 70Z', fill: '#f0c866' },
    { d: 'M57 63 Q59 48 78 42 Q118 33 160 40 Q183 46 185 61 Q120 73 57 63Z', fill: '#f0c866' },
    { d: 'M51 57 Q120 69 190 55 Q199 65 191 78 Q122 91 52 80 Q43 69 51 57Z', fill: '#f0c866', dots: false },
  ],
  detail: `<path d="M144 46 Q149 51 154 55 M119 45 Q125 50 131 56 M95 46 Q102 52 106 56 M74 50 Q78 54 81 56 M86 55 Q91 51 96 46 M109 56 Q115 50 121 45 M134 56 Q140 50 145 46 M159 56 Q163 52 167 49 M148 88 Q156 95 161 100 M124 88 Q129 92 134 97 M99 87 Q104 92 109 96 M74 88 Q80 93 86 98 M162 167 Q166 171 170 174 M141 169 Q153 180 165 192 M117 169 Q130 181 143 193 M91 168 Q106 181 118 192 M72 174 Q83 183 94 193 M77 102 Q86 94 92 88 M106 97 Q111 92 116 88 M131 96 Q136 92 141 87 M72 172 Q76 168 79 166 M154 98 Q160 93 166 88 M75 192 Q87 180 99 169 M97 193 Q110 181 123 169 M122 192 Q136 179 149 168 M146 193 Q158 183 170 172" fill="none" stroke="${C.brown}" stroke-width="6" stroke-linecap="round"/>`,
  face: { x: 121, y: 125, s: 0.82 }, arms: [[68, 146], [175, 144]], legs: [[100, 206], [143, 206]],
}); }

{ const { C, INK } = Cast; Cast.add({
  id: 'prawn', name: ['Prawn', 'กุ้ง'],
  parts: [
    { d: 'M164 58 Q142 14 94 13 Q58 12 34 28 Q28 37 37 41 Q62 26 94 27 Q130 30 146 62ZM140 64 Q118 34 84 39 Q46 46 31 80 Q31 91 42 88 Q56 58 86 53 Q112 52 124 72Z', fill: C.coral, dots: false },
    { d: 'M164 172 Q158 142 176 116 Q188 126 190 144 Q198 128 212 122 Q214 142 204 158 Q212 158 213 168 Q208 186 192 188 Q188 206 174 212 Q164 200 168 186Z', fill: C.coral, dots: false },
    { d: 'M104 172 Q102 140 116 136 Q127 138 124 162 Q124 142 137 140 Q148 143 142 164 Q146 147 158 147 Q168 152 158 180 Q130 190 104 172Z', fill: C.coral, dots: false },
    { d: 'M68 84 Q42 88 38 114 Q24 137 39 160 Q45 189 74 198 Q97 219 126 210 Q158 213 178 188 Q184 174 168 162 Q140 169 128 166 Q112 160 104 146 Q104 130 112 124 L126 100Z', fill: C.orange },
    { d: 'M68 68 Q84 44 118 42 Q142 40 160 46 L168 35 L174 41 L185 28 L190 33 Q202 26 213 16 Q206 38 180 60 Q196 82 190 100 Q180 124 138 128 Q92 131 70 114 Q54 92 68 68Z', fill: C.orange },
  ],
  detailAfter: 3,
  detail: `<path d="M38 114 L112 124 L109 133 L35 133 Q35 124 38 114Z M39 160 L104 146 L109 153 L51 179 Q44 170 39 160Z M74 198 L116 163 L126 165 L95 207 Q84 204 74 198Z M126 210 L140 169 L151 166 L149 204 Q138 208 126 210Z" fill="${C.cream}"/><path d="M38 114 Q76 113 112 124 M39 160 Q70 147 104 146 M74 198 Q91 176 116 163 M126 210 Q127 188 140 169" fill="none" stroke="${INK}" stroke-width="6" stroke-linecap="round"/>`,
  face: { x: 127, y: 79, s: 0.84 }, arms: [[52, 128], [184, 108]], legs: [[92, 202], [134, 205]],
}); }

{
  const { C, INK } = Cast;
  Cast.add({
    id: 'mic', name: ['Microphone', 'ไมค์'],
    parts: [
      { d: 'M84 130 Q120 140 160 128 Q152 166 150 198 Q150 214 136 216 Q118 219 104 216 Q92 214 92 198 Q92 164 84 130Z', fill: C.coral },
      { d: 'M112 8 Q158 4 180 36 Q196 66 180 98 Q168 122 144 127 Q118 132 92 126 Q64 116 55 90 Q46 54 68 28 Q86 9 112 8Z', fill: '#c9cfdf' },
      { d: 'M78 116 Q120 128 164 113 Q176 114 174 126 Q172 138 160 140 Q120 148 82 142 Q70 139 69 128 Q68 116 78 116Z', fill: C.gold, dots: false },
    ],
    detailAfter: 1,
    detail: `<path d="M58 78 Q63 88 68 94 M61 49 Q61 58 66 68 M72 30 Q70 40 77 51 M87 19 Q85 27 94 40 M102 12 Q101 20 116 34 M116 12 Q130 23 159 49 M168 58 Q179 73 179 87 M131 12 Q163 25 182 58 M109 12 Q77 25 58 58 M124 12 Q110 23 81 49 M72 58 Q61 73 61 87 M138 12 Q139 20 124 34 M153 19 Q155 27 146 40 M168 30 Q170 40 163 51 M179 49 Q179 58 174 68 M182 78 Q177 88 172 94" fill="none" stroke="${INK}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>`,
    face: { x: 120, y: 70, s: 0.88 }, arms: [[62, 96], [178, 94]], legs: [[104, 210], [139, 210]],
    front: `<path d="M115 160 Q122 157 129 160 Q131 173 128 186 Q122 189 116 186 Q113 173 115 160Z" fill="${C.white}" stroke="${INK}" stroke-width="6"/>`,
  });
}

{
  const { C, INK } = Cast;
  const line = (d) => `<path d="${d}" fill="none" stroke="${INK}" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>`;
  Cast.add({
    id: 'coconut', name: ['Coconut', 'มะพร้าว'],
    parts: [
      { d: 'M46 92 Q32 118 38 150 Q48 190 84 208 Q116 222 152 210 Q188 196 199 154 Q206 116 190 88Z', fill: C.leaf },
      { d: 'M76 58 Q118 42 164 54 Q186 70 201 87 Q206 97 196 102 Q180 109 165 104 Q152 99 146 91 Q138 106 120 108 Q101 107 92 92 Q84 106 66 108 Q48 108 38 99 Q34 91 43 83 Q56 70 76 58Z', fill: C.white, dots: false },
      { d: 'M80 54 Q98 42 120 45 Q146 40 163 51 Q175 60 164 69 Q150 73 142 78 Q118 74 97 80 Q86 72 74 69 Q68 61 80 54Z', fill: C.cream, dots: false },
      { d: 'M110 64 Q102 45 88 43 Q68 46 52 48 Q42 40 48 29 Q74 23 98 24 Q124 32 131 58 Q122 68 110 64Z', fill: C.coral, dots: false },
    ],
    detailAfter: 1,
    detail: line('M95 78 Q91 84 92 92 M144 77 Q147 84 146 91') + line('M83 191 q2 6 7 9 M121 196 q-2 6 0 10 M159 190 q-1 7 -6 10'),
    face: { x: 120, y: 139, s: 1 }, arms: [[48, 160], [186, 158]], legs: [[100, 206], [142, 206]],
  });
}

{ const { C, INK } = Cast, hide = '#7b6d70'; Cast.add({
  id: 'buffalo', name: ['Water buffalo', 'ควาย'],
  parts: [
    { d: 'M120 90 C70 98 28 84 29 52 Q32 22 70 15 Q80 16 74 24 Q54 34 58 48 Q68 62 120 60 Q172 62 184 46 Q186 32 168 23 Q162 14 173 13 Q210 20 213 50 C214 84 170 96 120 90Z', fill: C.cream, dots: false },
    { d: 'M78 94 Q52 90 33 106 Q35 123 56 124 Q74 122 84 112Z', fill: hide, dots: false },
    { d: 'M160 92 Q186 86 208 101 Q207 118 187 121 Q168 120 156 110Z', fill: hide, dots: false },
    { d: 'M118 47 Q142 44 155 58 Q176 78 175 108 Q172 130 182 148 C194 178 184 206 156 212 Q120 219 86 212 C54 204 50 178 62 148 Q70 130 65 108 Q62 80 82 60 Q96 46 118 47Z', fill: hide },
  ],
  detail: `<path d="M41 68 q7 -2 10 -8 M57 78 q5 -5 6 -11 M201 66 q-7 -3 -10 -9 M186 77 q-5 -5 -6 -11" fill="none" stroke="${INK}" stroke-width="6" stroke-linecap="round"/><path d="M76 178 Q98 191 121 191 Q146 190 166 176 Q166 187 158 193 Q143 205 121 206 Q98 205 84 195 Q77 189 76 178Z" fill="${C.cream}"/>`,
  face: { x: 119, y: 92, s: 0.98 }, arms: [[62, 162], [181, 160]], legs: [[98, 206], [142, 206]], mouth: false,
  front: `<g stroke="${INK}" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"><path d="M82 126 Q92 114 120 115 Q150 113 159 125 Q172 139 163 155 Q150 169 120 168 Q90 170 77 156 Q68 140 82 126Z" fill="${C.cream}"/><path d="M88 126 Q98 117 120 118 Q144 116 153 125 Q158 137 146 145 Q122 152 96 146 Q82 138 88 126Z" fill="${INK}" stroke="none"/><path d="M103 130 q-3 5 2 7 M138 129 q4 5 -1 7" fill="none" stroke="${hide}" stroke-width="8"/><path d="M99 155 Q120 160 143 153" fill="none" stroke-width="6"/></g>`,
}); }

{ const { C, INK } = Cast; Cast.add({
  id: 'drumstick', name: ['Fried chicken', 'น่องไก่ทอด'],
  parts: [
    { d: 'M128 88 Q136 64 136 47 Q117 47 116 29 Q118 9 135 10 Q145 11 150 20 Q160 7 174 14 Q188 24 180 39 Q173 50 161 49 Q156 68 158 92Z', fill: C.white, dots: false },
    { d: 'M114 84 Q116 68 131 72 Q142 63 154 74 Q170 72 171 88 Q185 93 181 107 Q195 112 191 125 Q205 134 199 149 Q208 162 197 174 Q197 192 181 194 Q174 209 157 207 Q144 219 128 212 Q112 220 99 210 Q82 213 73 199 Q55 197 53 181 Q38 171 44 156 Q36 141 48 131 Q48 114 65 110 Q70 92 88 95 Q96 80 114 84Z', fill: '#e0892f' },
  ],
  detail: `<g fill="${C.gold}"><path d="M124 86 q10 -7 17 0 q3 9 -8 11 q-12 0 -9 -11Z"/><path d="M58 168 q10 -4 13 5 q0 10 -9 9 q-9 -5 -4 -14Z"/><path d="M94 196 q10 -7 18 0 q1 9 -9 9 q-10 0 -9 -9Z"/><path d="M174 172 q10 -4 13 5 q-2 9 -11 8 q-8 -5 -2 -13Z"/></g>`
    + `<path d="M80 109 q4 -8 12 -6 M156 92 q8 0 9 8 M55 137 q-1 -8 6 -11 M182 130 q6 5 3 12 M127 200 q8 4 15 -2 M157 192 q8 0 11 -7" fill="none" stroke="${INK}" stroke-width="6" stroke-linecap="round"/>`,
  face: { x: 121, y: 136, s: 1 }, arms: [[50, 158], [194, 154]], legs: [[100, 205], [143, 205]],
}); }

{
  const { C, INK } = Cast;
  const line = (d, w, c) => `<path d="${d}" fill="none" stroke="${c || INK}" stroke-width="${w || 6}" stroke-linecap="round" stroke-linejoin="round"/>`;
  const flower = (x, y) => [0, 72, 144, 216, 288].map((a) => { const r = a * Math.PI / 180, px = (x + 9 * Math.sin(r)).toFixed(0), py = (y - 9 * Math.cos(r)).toFixed(0); return `M${px - 6} ${py} a6 6 0 1 0 12 0 a6 6 0 1 0 -12 0Z`; }).join(' ');
  Cast.add({
    id: 'piggy', name: ['Piggy bank', 'กระปุกหมู'],
    parts: [
      { d: 'M116 56 Q168 52 192 86 Q214 114 209 156 Q202 200 160 211 Q120 220 82 212 Q40 202 32 160 Q25 116 50 84 Q74 56 116 56Z', fill: C.red },
      { d: 'M86 66 Q74 48 52 46 Q32 46 30 66 Q30 88 42 104 Q50 110 54 98 Q64 80 86 66Z', fill: C.red, dots: false },
      { d: 'M156 64 Q170 44 190 44 Q212 46 212 68 Q211 90 200 104 Q190 108 187 96 Q178 78 156 64Z', fill: C.red, dots: false },
      { d: 'M94 82 Q82 64 86 43 Q94 13 124 11 Q154 13 160 43 Q162 66 150 82 Q120 88 94 82Z', fill: C.gold, dots: false },
    ],
    detail: line('M80 82 Q120 91 165 80', 9) + line('M107 65 Q100 54 104 42 Q111 28 124 27 Q138 29 143 43 Q145 56 139 65', 5)
      + `<path d="${flower(66, 184)} ${flower(177, 183)}" fill="${C.gold}"/>`,
    face: { x: 121, y: 122, s: 1 }, mouth: false, arms: [[42, 154], [200, 152]], legs: [[98, 206], [144, 206]],
    front: `<path d="M90 156 Q92 137 122 138 Q152 136 154 156 Q154 178 122 179 Q90 179 90 156Z" fill="${C.pink}" stroke="${INK}" stroke-width="7"/><path d="M111 153 q-2 6 0 11 M133 152 q2 6 0 11" fill="none" stroke="${INK}" stroke-width="8" stroke-linecap="round"/>`,
  });
}

{ const { C, INK } = Cast; Cast.add({
  id: 'toast', name: ['Milk toast', 'ขนมปังสังขยา'],
  parts: [
    { d: 'M54 108 Q28 98 31 62 Q36 20 84 20 Q128 12 166 17 Q206 20 209 58 Q211 92 191 105 Q195 144 202 184 Q204 212 176 213 Q124 221 72 214 Q45 212 48 186 Q56 150 54 108Z', fill: C.brown },
    { d: 'M65 106 Q46 94 48 68 Q52 40 84 39 Q118 34 146 37 Q174 40 176 66 Q181 94 168 106 Q170 144 176 178 Q177 198 158 199 Q118 205 80 200 Q60 199 62 180 Q68 146 65 106Z', fill: C.cream },
    { d: 'M43 68 Q40 35 82 35 Q118 28 154 32 Q192 34 199 60 Q206 86 200 116 Q196 131 186 128 Q177 125 178 108 Q180 86 168 83 Q157 82 153 93 Q145 105 137 93 Q131 79 118 81 Q107 83 103 94 Q94 105 86 91 Q80 80 76 92 Q77 104 72 119 Q66 131 57 125 Q49 118 52 104 Q54 88 43 68Z', fill: '#74bf5e' },
  ],
  detail: `<path d="M64 65 Q67 52 82 51 M98 50 l5 -1" fill="none" stroke="${INK}" stroke-width="6" stroke-linecap="round"/><path d="M184 148 q0 7 3 14 M189 180 l1 4" fill="none" stroke="${INK}" stroke-width="6" stroke-linecap="round"/>`,
  face: { x: 118, y: 140, s: 0.95 }, arms: [[56, 160], [191, 156]], legs: [[102, 208], [145, 208]],
}); }

{ const { C, INK } = Cast; Cast.add({
  id: 'dimsum', name: ['Siu mai', 'ขนมจีบ'],
  parts: [
    { d: 'M31 186 Q28 160 72 156 Q122 150 172 156 Q214 160 211 186Z', fill: C.brown, dots: false },
    { d: 'M62 80 Q52 58 72 50 Q76 32 94 34 Q108 16 126 27 Q146 22 154 40 Q174 42 178 60 Q184 72 176 84Z', fill: '#d9826a', dots: false },
    { d: 'M62 95 Q42 92 41 77 Q44 60 59 68 Q68 56 81 70 Q92 60 104 73 Q118 63 130 73 Q143 60 154 70 Q168 56 178 67 Q195 62 197 77 Q194 92 176 97 Q202 116 199 150 Q192 198 158 202 Q120 208 84 202 Q48 196 43 154 Q40 114 62 95Z', fill: C.gold },
    { d: 'M31 178 Q28 168 40 171 Q120 192 202 170 Q214 168 212 179 Q212 196 207 206 Q202 215 188 214 Q122 220 58 215 Q42 215 37 206 Q32 194 31 178Z', fill: C.cream },
  ],
  detail: `<circle cx="110" cy="45" r="15" fill="${C.orange}" stroke="${INK}" stroke-width="6"/><circle cx="147" cy="52" r="10" fill="${C.leaf}" stroke="${INK}" stroke-width="6"/>`
    + `<path d="M61 72 Q68 80 67 92 M83 75 Q86 82 84 90 M105 78 Q107 84 106 88 M130 78 Q129 84 130 88 M154 75 Q151 82 154 90 M177 72 Q170 82 173 93" fill="none" stroke="${INK}" stroke-width="6" stroke-linecap="round"/>`
    + `<path d="M39 193 Q122 210 205 192" fill="none" stroke="${C.brown}" stroke-width="7" stroke-linecap="round"/><path d="M150 189 l-3 20 M164 187 l-2 20" fill="none" stroke="${INK}" stroke-width="6" stroke-linecap="round"/>`,
  face: { x: 121, y: 123, s: 0.95 }, arms: [[50, 146], [193, 143]], legs: [[100, 208], [143, 208]],
}); }

{ const { C, INK } = Cast; Cast.add({
  id: 'rooster', name: ['Rooster', 'ไก่'],
  parts: [
    { d: 'M126 196 Q150 140 146 84 Q142 30 174 20 Q212 18 213 72 Q212 80 205 74 Q198 66 193 67 Q213 82 213 122 Q211 130 204 123 Q199 117 194 118 Q210 134 208 168 Q206 176 199 170 Q184 202 136 210Z', fill: C.leaf },
    { d: 'M66 64 Q54 44 64 28 Q76 26 83 40 Q82 18 96 10 Q108 14 109 34 Q116 14 131 16 Q138 26 132 44 Q144 36 152 46 Q152 62 136 72Z', fill: C.red, dots: false },
    { d: 'M50 130 Q30 170 52 198 Q78 219 114 214 Q150 214 164 190 Q174 160 156 130Z', fill: C.brown },
    { d: 'M102 46 C134 42 152 66 154 96 Q156 126 172 148 Q163 156 152 151 Q148 168 137 172 Q128 168 124 162 Q117 178 106 181 Q94 174 90 161 Q80 174 68 172 Q59 164 57 151 Q45 157 33 150 Q47 128 48 98 C48 66 72 46 102 46Z', fill: C.orange },
  ],
  detail: `<path d="M193 67 Q182 56 172 58 M194 118 Q185 104 175 104 M199 170 Q192 152 180 149" fill="none" stroke="${INK}" stroke-width="7" stroke-linecap="round"/><path d="M138 192 q8 6 15 -1 M64 193 q8 6 16 0" fill="none" stroke="${INK}" stroke-width="6" stroke-linecap="round"/>`,
  face: { x: 102, y: 88, s: 0.97 }, arms: [[46, 162], [164, 166]], legs: [[86, 207], [128, 208]], mouth: false,
  front: `<g stroke="${INK}" stroke-width="7" stroke-linecap="round" stroke-linejoin="round" fill="${C.red}"><path d="M108 126 Q124 142 123 158 Q119 171 108 165 Q100 150 100 126Z"/><path d="M98 126 Q84 144 86 160 Q92 173 103 165 Q111 148 107 126Z"/><path d="M76 116 Q88 103 103 101 Q121 102 131 114 Q122 134 104 142 Q86 135 76 116Z" fill="${C.gold}"/><path d="M86 119 Q103 125 121 117" fill="none" stroke-width="6"/></g>`,
}); }

{ const { C, INK } = Cast; Cast.add({
  id: 'mortar', name: ['Papaya salad mortar', 'ครกส้มตำ'],
  parts: [
    { d: 'M46 82 Q60 66 120 66 Q184 64 196 80 Q186 100 120 100 Q58 100 46 82Z', fill: C.bark, dots: false },
    { d: 'M102 92 Q122 66 140 44 Q134 26 152 13 Q172 3 190 14 Q206 30 194 48 Q182 62 168 62 Q154 80 142 98 Q118 104 104 92Z', fill: C.gold },
    { d: 'M50 92 Q120 106 191 89 Q192 132 174 164 Q163 180 162 192 Q174 199 175 210 Q168 217 156 216 Q118 218 84 216 Q68 217 67 209 Q68 199 80 193 Q79 180 68 164 Q48 130 50 92Z', fill: '#cf6d45' },
    { d: 'M42 80 Q58 92 120 93 Q184 92 198 77 Q210 86 203 101 Q184 114 120 114 Q58 116 39 104 Q31 90 42 80Z', fill: '#cf6d45', dots: false },
  ],
  detail: `<path d="M84 192 Q120 200 158 191" fill="none" stroke="${INK}" stroke-width="6" stroke-linecap="round"/>`
    + `<g stroke="${INK}" stroke-width="5" stroke-linejoin="round"><path d="M62 82 Q74 66 92 78 Q96 86 88 88 Q78 80 70 90 Q60 92 62 82Z" fill="${C.mint}"/><path d="M80 80 Q92 74 94 90 Q94 104 88 116 Q78 116 82 104 Q86 92 78 90Z" fill="${C.mint}"/><path d="M158 86 Q176 74 192 90 Q202 102 200 118 Q190 112 184 102 Q174 96 162 98 Q152 94 158 86Z" fill="${C.red}"/></g>`,
  face: { x: 120, y: 139, s: 0.85 }, arms: [[62, 142], [180, 140]], legs: [[100, 210], [142, 210]],
}); }

{ const { C, INK } = Cast, meat = '#d98b45'; Cast.add({
  id: 'meatballs', name: ['Meatball skewer', 'ลูกชิ้น'],
  parts: [
    { d: 'M107 127 L196 16 Q208 5 212 8 Q215 13 206 26 L118 135Z', fill: C.cream, dots: false },
    { d: 'M198 28 C206 35 207 47 200 56 C193 64 181 65 172 58 C163 50 162 38 169 30 C176 21 189 20 198 28Z', fill: meat },
    { d: 'M164 55 C175 59 181 70 177 81 C173 91 162 96 151 92 C139 88 133 76 137 66 C141 56 153 51 164 55Z', fill: meat },
    { d: 'M133 87 C144 87 153 96 153 107 C153 118 144 126 133 126 C122 126 112 118 112 107 C112 96 122 87 133 87Z', fill: meat },
    { d: 'M87 112 C119 112 144 134 144 162 C144 191 119 213 87 213 C54 213 29 191 29 162 C29 134 54 112 87 112Z', fill: meat },
  ],
  detail: `<path d="M120 100 Q128 95 130 96 Q125 105 127 109 Q136 103 139 104 Q135 114 139 117 M146 68 Q153 63 156 65 Q151 74 153 78 Q162 71 165 72 Q161 82 165 85 M172 37 Q179 31 182 33 Q177 42 179 46 Q188 39 191 40 Q187 50 191 53" fill="none" stroke="${C.red}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/><path d="M50 131 Q54 122 62 119 Q64 126 70 128 Q74 117 82 113 Q84 121 92 124 Q95 115 103 114 Q106 122 112 126 Q116 124 120 123" fill="none" stroke="${C.red}" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/>`,
  face: { x: 86, y: 161, s: 0.9 }, arms: [[36, 176], [139, 176]], legs: [[70, 206], [110, 206]],
}); }

