// The narration, scene by scene.
// `ar`  = Darija in Arabic letters → sent to ElevenLabs (better pronunciation)
// `lat` = Darija in Latin letters  → shown as subtitles
export type Line = { id: string; ar: string; lat: string };
export type Scene = { id: string; lines: Line[] };

export const SCENES: Scene[] = [
  {
    id: 'intro',
    lines: [
      { id: 'l01', ar: 'تخيّل مدرسة… فين كلشي كيتجمع فبلاصة وحدة.', lat: 'Tkhayyel madrasa… fin kolchi kayttjma3 f blassa wa7da.' },
      { id: 'l02', ar: 'هادا هو إس إم دابليو. الموقع ديال التسيير ديال المدرسة.', lat: 'Hada howa SMW. Site dyal tasyir dyal lmadrasa.' },
    ],
  },
  {
    id: 'card',
    lines: [
      { id: 'l03', ar: 'كل تلميذ عندو كارطة وحدة.', lat: 'Kol tilmid 3ando carte wa7da.' },
      { id: 'l04', ar: 'فيها كيو آر كود، و كود سري ديال عشرة ديال الحروف.', lat: 'Fiha QR code, w code sirri dyal 3achra d l7orouf.' },
      { id: 'l05', ar: 'بها كتدخل فثانية… و الوالدين تاهوما كيدخلو بنفس الكود.', lat: 'Biha katdkhol f tanya… w lwalidin tahoma kaydkhlo b nefs l-code.' },
      { id: 'l06', ar: 'ضاعت ليك؟ كتبدلها، و القديمة ما بقاتش خدامة.', lat: 'Da3t lik? Katbeddelha, w l9dima ma b9atch khddama.' },
    ],
  },
  {
    id: 'join',
    lines: [
      { id: 'l07', ar: 'التلميذ الجديد كيصاوب البروفيل ديالو فربعة ديال الخطوات.', lat: 'Tilmid jdid kaysawb profil dyalo f reb3a d lkhatawat.' },
      { id: 'l08', ar: 'كود المدرسة، التصويرة، المادة اللي كيبغي، و شي أسئلة على الطريقة باش كيقرا.', lat: 'Code dyal lmadrasa, tswira, lmadda li kaybghi, w chi as2ila 3la tari9a bach kay9ra.' },
    ],
  },
  {
    id: 'home',
    lines: [
      { id: 'l09', ar: 'ملي كتدخل، كتلقى الصفحة ديالك كاملة.', lat: 'Mlli katdkhol, katl9a sf7a dyalek kamla.' },
      { id: 'l10', ar: 'المعدل ديالك… واش طلع ولا هبط هاد الشهر.', lat: 'Lmo3addal dyalek… wach tla3 wla hbat had chhar.' },
      { id: 'l11', ar: 'و خطة ديال المراجعة مصاوبة غير ليك، على حساب المادة اللي خاصها الخدمة.', lat: 'W khotta dyal lmoraja3a msawba ghir lik, 3la 7sab lmadda li khassha lkhedma.' },
      { id: 'l12', ar: 'و الحضور ديالك: كل مربع نهار. لخضر، يعني جيتي فالوقت.', lat: 'W l7odour dyalek: kol morabba3 nhar. Lkhder, ya3ni jiti f lwa9t.' },
      { id: 'l13', ar: 'و الجرس كيقولك شنو جديد: نقطة جديدة، ولا ملاحظة من الأستاذ.', lat: 'W jjaras kay9ollek chno jdid: no9ta jdida, wla molaha9a mn lostad.' },
    ],
  },
  {
    id: 'people',
    lines: [
      { id: 'l14', ar: 'تقدر تقلب على صحابك، و تشوف البروفيل ديالهم.', lat: 'T9der t9alleb 3la s7abek, w tchouf profil dyalhom.' },
      { id: 'l15', ar: 'ولكن النقط ديالهم؟ لا. النقط كتبقى سرية.', lat: 'Walakin no9at dyalhom? La. No9at katb9a sirriya.' },
    ],
  },
  {
    id: 'teacher',
    lines: [
      { id: 'l16', ar: 'دابا… الأستاذ.', lat: 'Daba… lostad.' },
      { id: 'l17', ar: 'كيدخل بكود سري، ما كيعرفوه غير الأساتذة.', lat: 'Kaydkhol b code sirri, ma kay3arfouh ghir l2asatida.' },
      { id: 'l18', ar: 'دفتر النقط بحال إكسيل: كتكتب النقطة، و كتتسجل بوحدها.', lat: 'Daftar no9at b7al Excel: katkteb no9ta, w kattsjjel bou7dha.' },
      { id: 'l19', ar: 'و إلا كانو عندك النقط ديجا فإكسيل، كتطلعهم فثواني.', lat: 'W ila kano 3andek no9at déjà f Excel, katla3hom f tawani.' },
    ],
  },
  {
    id: 'attendance',
    lines: [
      { id: 'l20', ar: 'الحضور ولا ساهل: كتسكاني الكارطة فالباب… بيب… تسجل.', lat: 'L7odour wla sahel: katscanni l-carte f lbab… bip… tsajjel.' },
      { id: 'l21', ar: 'و اللي ما عندوش التيليفون؟ الأستاذ كيضغط: حاضر، معطل، ولا غايب.', lat: 'W li ma3ndouch tilifoun? Lostad kaydghat: 7ader, m3attal, wla ghayeb.' },
    ],
  },
  {
    id: 'phone',
    lines: [
      { id: 'l22', ar: 'كيخدم مزيان فالتيليفون… و فيه حتى الوضع الليلي.', lat: 'Kaykhdem mzyan f tilifoun… w fih 7ta l-mode lili.' },
    ],
  },
  {
    id: 'safety',
    lines: [
      { id: 'l23', ar: 'و الأمان؟ الأكواد السرية مخبية فالسيرفر، و كل صفحة كتتأكد شكون نتا.', lat: 'W l2aman? Lacwad sirriya mkhebbya f server, w kol sf7a katt2akked chkoun nta.' },
    ],
  },
  {
    id: 'outro',
    lines: [
      { id: 'l24', ar: 'إس إم دابليو. كارطة وحدة… كلشي فيها.', lat: 'SMW. Carte wa7da… kolchi fiha.' },
    ],
  },
];

export const ALL_LINES = SCENES.flatMap((s) => s.lines);
