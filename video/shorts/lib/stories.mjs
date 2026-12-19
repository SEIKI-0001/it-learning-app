// Fictional setups illustrate repository-authored concepts; not real incidents.
export const STORIES={
 'tech-binary-data':{title:'0と1しか使えない店で、5円を払うには？',label:'ふしぎな値札',format:'quiz',beats:[
 ['0と1しか書けない店で、5円のガムを買ってください。','hook','shop','5円なのに、5がない。','conceptCard.body'],
 ['店員が出した値札は、ゼロ、イチ、ゼロ、イチ。これで5円だと言うんです。','example','bits','0101円？','checkQuestions[0].prompt'],
 ['適当に数字を並べたわけではありません。左から、八、四、二、一という重さのスイッチです。','explain','weights','8・4・2・1','checkQuestions[0].explanation'],
 ['一なら点灯、ゼロなら消灯。光っている場所の数字だけ、足してみてください。','question','lights','点灯だけ足す','checkQuestions[0].explanation'],
 ['四と一が光っているので、合わせて五。だからゼロイチゼロイチで、五を表せます。','answer','sum','4 + 1 = 5','checkQuestions[0].explanation'],
 ['では、四つ全部を光らせると？八、四、二、一を足して、十五です。','question','all','全部オンなら？ → 15','conceptCard.body'],
 ['コンピュータも、こんなふうにゼロと一の組み合わせで数を表します。一桁増やすと、組み合わせは二倍。','explain','double','1桁増えると、2倍','conceptCard.body'],
 ['使える数字は二つだけ。でも、桁を増やせば大きな数も表せる。あの謎の値札、もう読めますね。','summary','shop','0101 = 5','summary']
 ]},
 'tech-network-address':{title:'ネットが住所の数字だらけになったら？',label:'ネットの住所案内',format:'story',beats:[
 ['もし、いつものサイトに名前がなかったら。毎回、住所の数字を覚えて入力できますか？','hook','lost','名前が消えたネット','conceptCard.body'],
 ['ここからは、ネットを街にたとえます。あなたは、行きたいお店の名前だけ知っています。','example','city','ネットを街にたとえると','conceptCard.analogy'],
 ['でも、配達する人には場所の情報が必要。名前だけの荷物では、行き先が決まりません。','example','parcel','名前だけでは届かない','conceptCard.analogy'],
 ['そこで案内係の登場。名前に対応する住所を調べて、教えてくれます。','explain','lookup','名前 → 住所','conceptCard.body'],
 ['ネットで、この役割を担う仕組みがDNS。ドメイン名から、対応するIPアドレスを調べます。','answer','route','DNSが住所を調べる','conceptCard.body'],
 ['住所が分かったら、今度はその行き先と通信。案内係がサイトの中身まで届けるわけではありません。','explain','delivery','住所を聞く → 通信する','conceptCard.diagram'],
 ['実際の仕組みは、もっと複雑です。でも、名前を住所に結びつける、という役割は同じ。','explain','city','これは仕組みのたとえ','conceptCard.body'],
 ['覚えやすい名前の裏側で、住所を調べている。いつものサイトを開く、その一瞬にも案内係がいるんです。','summary','lookup','名前で探せる、その理由。','summary']
 ]},
 'tech-security-cia':{title:'絶対に開かない金庫は、安全なのか？',label:'金庫の落とし穴',format:'comparison',beats:[
 ['誰にも開けられない金庫を作りました。持ち主のあなたにも、開けられません。これって、安全？','hook','vault','最強の金庫、完成？','conceptCard.body'],
 ['秘密は守れています。でも、必要なときに使えない。守り方としては、困りますよね。','example','locked','持ち主も開けられない','conceptCard.analogy'],
 ['情報を守るときは、三つの視点があります。金庫の中に、大切なノートがあると想像してください。','explain','notebook','ノートを守る3条件','conceptCard.body'],
 ['一つ目は、見ていい人だけが見られること。これが機密性。秘密のノートを、他人に見せない。','explain','privacy','機密性：勝手に見せない','conceptCard.body'],
 ['二つ目は、中身が勝手に変えられないこと。これが完全性。残高の数字が変わったら、大問題です。','explain','integrity','完全性：勝手に変えない','conceptCard.body'],
 ['三つ目は、必要なときに使えること。これが可用性。持ち主が、必要なノートを取り出せる。','answer','open','可用性：必要なときに使える','conceptCard.body'],
 ['絶対に開かない金庫は、この三つ目で失敗。秘密を守ることだけが、安全ではなかったんです。','explain','balance','秘密だけ守っても足りない','checkQuestions[2].prompt'],
 ['見せない。変えさせない。使える。あなたなら、どれか一つ欠けた金庫に、大事なものを預けますか？','summary','balance','見せない・変えない・使える','summary']
 ]}
};
export function storyEdition(base){
 const s=STORIES[base.topicId];
 const lines=s.beats.map(([text,kind,visual,headline,sourceField],i)=>({id:`line-${i}`,text:i===0&&base.hookVariant==='B'?`ちょっと想像してください。${text}`:text,kind,visual,headline,sourceField}));
 return {...base,version:2,edition:'story',title:s.title,seriesLabel:s.label,format:s.format,lines,storyboard:lines.map(l=>({lineId:l.id,visual:l.visual,headline:l.headline})),voice:{provider:'voicevox',speaker:2,name:'四国めたん',style:'ノーマル',credit:'VOICEVOX:四国めたん',speedScale:1.05},editorial:{fictionalSetup:true,objective:'viewer_curiosity',serviceCTA:false}};
}
