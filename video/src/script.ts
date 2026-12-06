// The narration, scene by scene (v2: every feature, incl. homework, teacher accounts, approvals, reports).
// `ar`  = Darija in Arabic letters → sent to ElevenLabs (better pronunciation)
// `lat` = Darija in Latin letters  → shown as subtitles
export type Line = { id: string; ar: string; lat: string };
export type Scene = { id: string; lines: Line[] };

export const SCENES: Scene[] = [
  { id: 'intro', lines: [
    { id: 'l01', ar: 'تخيّل مدرسة… فين كلشي كيتجمع فبلاصة وحدة.', lat: 'Tkhayyel madrasa… fin kolchi kayttjma3 f blassa wa7da.' },
    { id: 'l02', ar: 'هادا هو إس إم دابليو. الموقع ديال التسيير ديال المدرسة.', lat: 'Hada howa SMW. Site dyal tasyir dyal lmadrasa.' },
  ] },
  { id: 'card', lines: [
    { id: 'l03', ar: 'كل تلميذ عندو كارطة وحدة.', lat: 'Kol tilmid 3ando carte wa7da.' },
    { id: 'l04', ar: 'فيها كيو آر كود، و كود سري ديال عشرة ديال الحروف.', lat: 'Fiha QR code, w code sirri dyal 3achra d l7orouf.' },
    { id: 'l05', ar: 'بها كتدخل فثانية… و الوالدين تاهوما كيدخلو بنفس الكود.', lat: 'Biha katdkhol f tanya… w lwalidin tahoma kaydkhlo b nefs l-code.' },
    { id: 'l06', ar: 'ضاعت ليك؟ كتبدلها، و القديمة ما بقاتش خدامة.', lat: 'Da3t lik? Katbeddelha, w l9dima ma b9atch khddama.' },
  ] },
  { id: 'signin', lines: [
    { id: 'l07', ar: 'كتدخل بجوج ديال الطرق: كتسكاني الكارطة، ولا كتكتب الكود.', lat: 'Katdkhol b jouj d tourou9: katscanni l-carte, wla katkteb l-code.' },
    { id: 'l08', ar: 'و الأساتذة عندهم صفحة ديالهم بوحدهم.', lat: 'W l2asatida 3andhom sf7a dyalhom bou7dhom.' },
  ] },
  { id: 'join', lines: [
    { id: 'l09', ar: 'التلميذ الجديد كيصاوب البروفيل ديالو فربعة ديال الخطوات.', lat: 'Tilmid jdid kaysawb profil dyalo f reb3a d lkhatawat.' },
    { id: 'l10', ar: 'كود المدرسة، التصويرة، المادة اللي كيبغي، و شي أسئلة على الطريقة باش كيقرا.', lat: 'Code dyal lmadrasa, tswira, lmadda li kaybghi, w chi as2ila 3la tari9a bach kay9ra.' },
    { id: 'l11', ar: 'ولكن… حتى يوافق عليه الأستاذ، حتى واحد ما كيشوفو.', lat: 'Walakin… 7ta ywaf9 3lih lostad, 7ta wa7ed ma kaychoufou.' },
    { id: 'l12', ar: 'هكا ما يقدرش شي واحد يدير راسو شي حد آخر.', lat: 'Hakka ma y9derch chi wa7ed ydir rasou chi 7ed akhor.' },
  ] },
  { id: 'home', lines: [
    { id: 'l13', ar: 'ملي كتدخل، كتلقى الصفحة ديالك كاملة.', lat: 'Mlli katdkhol, katl9a sf7a dyalek kamla.' },
    { id: 'l14', ar: 'المعدل ديالك… واش طلع ولا هبط هاد الشهر.', lat: 'Lmo3addal dyalek… wach tla3 wla hbat had chhar.' },
    { id: 'l15', ar: 'و خطة ديال المراجعة مصاوبة غير ليك، على حساب المادة اللي خاصها الخدمة.', lat: 'W khotta dyal lmoraja3a msawba ghir lik, 3la 7sab lmadda li khassha lkhedma.' },
    { id: 'l16', ar: 'كل مادة مقارنة مع القسم… و كتعرف فين نتا قوي.', lat: 'Kol madda m9arna m3a l9ism… w kat3ref fin nta 9wi.' },
    { id: 'l17', ar: 'و الحضور ديالك: كل مربع نهار. لخضر، يعني جيتي فالوقت.', lat: 'W l7odour dyalek: kol morabba3 nhar. Lkhder, ya3ni jiti f lwa9t.' },
  ] },
  { id: 'homework', lines: [
    { id: 'l18', ar: 'و الواجبات؟ الأستاذ كيحطها، و نتا كتشوفها ديريكت فالصفحة ديالك.', lat: 'W lwajibat? Lostad kay7ottha, w nta katchoufha direct f sf7a dyalek.' },
    { id: 'l19', ar: 'كل واجب عندو التاريخ ديالو… و ملي كتسالي، كتعلم عليه.', lat: 'Kol wajib 3ando tarikh dyalo… w mlli katsali, kat3allem 3lih.' },
    { id: 'l20', ar: 'و الأستاذ كيشوف شحال من واحد سالا.', lat: 'W lostad kaychouf ch7al mn wa7ed sala.' },
  ] },
  { id: 'updates', lines: [
    { id: 'l21', ar: 'و الجرس كيقولك شنو جديد: نقطة، واجب، ولا ملاحظة من الأستاذ.', lat: 'W jjaras kay9ollek chno jdid: no9ta, wajib, wla molaha9a mn lostad.' },
  ] },
  { id: 'people', lines: [
    { id: 'l22', ar: 'تقدر تقلب على صحابك، و تشوف البروفيل ديالهم.', lat: 'T9der t9alleb 3la s7abek, w tchouf profil dyalhom.' },
    { id: 'l23', ar: 'ولكن النقط ديالهم؟ لا. النقط كتبقى سرية.', lat: 'Walakin no9at dyalhom? La. No9at katb9a sirriya.' },
    { id: 'l24', ar: 'و إلا شفتي شي بروفيل مزور، كتبلغ عليه، و الأستاذ كيتصرف.', lat: 'W ila chefti chi profil mzawwer, katballagh 3lih, w lostad kayatsarraf.' },
  ] },
  { id: 'teachers', lines: [
    { id: 'l25', ar: 'دابا… الأستاذ.', lat: 'Daba… lostad.' },
    { id: 'l26', ar: 'كل أستاذ عندو الكود السري ديالو بوحدو.', lat: 'Kol ostad 3ando l-code sirri dyalo bou7do.' },
    { id: 'l27', ar: 'المدير كيزيد الأساتذة، و كيختار المواد ديال كل واحد.', lat: 'Lmodir kayzid l2asatida, w kaykhtar lmawad dyal kol wa7ed.' },
    { id: 'l28', ar: 'أستاذ الماط ما يقدرش يبدل نقط الفيزيك… و كلشي مسجل: شكون بدل شنو.', lat: 'Ostad lmaths ma y9derch ybeddel no9at lphysique… w kolchi msajjel: chkoun beddel chno.' },
  ] },
  { id: 'grades', lines: [
    { id: 'l29', ar: 'دفتر النقط بحال إكسيل: كتكتب النقطة، و كتتسجل بوحدها.', lat: 'Daftar no9at b7al Excel: katkteb no9ta, w kattsjjel bou7dha.' },
    { id: 'l30', ar: 'و إلا كانو عندك النقط ديجا فإكسيل، كتطلعهم فثواني.', lat: 'W ila kano 3andek no9at déjà f Excel, katla3hom f tawani.' },
  ] },
  { id: 'attendance', lines: [
    { id: 'l31', ar: 'الحضور ولا ساهل: كتسكاني الكارطة فالباب… بيب… تسجل.', lat: 'L7odour wla sahel: katscanni l-carte f lbab… bip… tsajjel.' },
    { id: 'l32', ar: 'و اللي ما عندوش التيليفون؟ الأستاذ كيضغط: حاضر، معطل، ولا غايب.', lat: 'W li ma3ndouch tilifoun? Lostad kaydghat: 7ader, m3attal, wla ghayeb.' },
  ] },
  { id: 'tools', lines: [
    { id: 'l33', ar: 'كليكة وحدة، و كتشوف كلشي على التلميذ… و الحسابات المزورة؟ كتمسحهم كاملين فمرة وحدة.', lat: 'Click wa7da, w katchouf kolchi 3la tilmid… w l7isabat lmzawra? Katmse7hom kamlin f merra wa7da.' },
  ] },
  { id: 'phone', lines: [
    { id: 'l34', ar: 'كيخدم مزيان فالتيليفون… و فيه حتى الوضع الليلي.', lat: 'Kaykhdem mzyan f tilifoun… w fih 7ta l-mode lili.' },
  ] },
  { id: 'safety', lines: [
    { id: 'l35', ar: 'و الأمان؟ الأكواد السرية مخبية فالسيرفر، و كل صفحة كتتأكد شكون نتا.', lat: 'W l2aman? Lacwad sirriya mkhebbya f server, w kol sf7a katt2akked chkoun nta.' },
  ] },
  { id: 'outro', lines: [
    { id: 'l36', ar: 'إس إم دابليو. كارطة وحدة… كلشي فيها.', lat: 'SMW. Carte wa7da… kolchi fiha.' },
  ] },
];

export const ALL_LINES = SCENES.flatMap((s) => s.lines);
