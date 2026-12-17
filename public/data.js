/* Shared character database: used by the server (Node) and the browser. */
(function(root){
'use strict';
/* ===================== CHARACTER DATABASE ===================== */
const UNI={
  op:{n:'One Piece',e:'🏴‍☠️',c:'#e5483f'},
  ds:{n:'Demon Slayer',e:'⚔️',c:'#1f9d6b'},
  jjk:{n:'Jujutsu Kaisen',e:'👁️',c:'#7b5cf0'},
  aot:{n:'Attack on Titan',e:'🧱',c:'#b08a52'},
  nar:{n:'Naruto & Shippuden',e:'🍥',c:'#f08a1c'}
};
const PRICE={S:500,A:400,B:300,C:200,D:100};
const TIER_COL={S:'#f5c451',A:'#ff6b78',B:'#ff9f43',C:'#4fd8a4',D:'#8fa3bd'};
const TIER_RANK={S:0,A:1,B:2,C:3,D:4};
const RAW={
op:`S:Monkey D. Luffy~Protagonist;Roronoa Zoro~Protagonist / Grey;Sanji~Protagonist / Grey;Nico Robin~Protagonist / Mystery;Shanks~Grey / Antagonist;Marshall D. Teach~Antagonist;Trafalgar Law~Grey / Protagonist;Portgas D. Ace~Protagonist;Monkey D. Dragon~Grey / Revolutionary;Gol D. Roger;Edward Newgate (Whitebeard);Kaido;Donquixote Doflamingo;Monkey D. Garp;Kozuki Oden;Vegapunk;Bartholomew Kuma;Imu
A:Nami~Supporting / Protagonist;Usopp~Protagonist;Sabo~Protagonist;Charlotte Linlin (Big Mom);Dracule Mihawk~Grey;Jinbe~Supporting / Mentor;Franky;Brook;Tony Tony Chopper;Boa Hancock~Supporting;Crocodile;Rob Lucci;Koby;Silvers Rayleigh;Yamato;Marco;Katakuri;Bon Clay;Vivi;Shirahoshi;Eustass Kid;Jewelry Bonney;Enel;Momonosuke;Kin'emon;Saint Saturn;Saint Garling;Saul;Fisher Tiger
B:Buggy;Smoker;King;Queen;Perona;Rebecca;Bartolomeo;Cavendish;Killer;Capone Bege;X Drake;Tashigi;Magellan;Shiryu;Gecko Moria;Arlong;Caesar Clown;Senor Pink;Kyros;Kiku;Denjiro;Hiyori;Pedro;Carrot;Dorry;Brogy;Queen Otohime;Tom;Zeff;Bell-mere
C:Jack;Basil Hawkins;Scratchmen Apoo;Urouge;Sentomaru;Hina;Hannyabal;Don Krieg;Kuro;Bellamy;Monet;Vergo;Baby 5;Diamante;Pica;Ashura Doji;Raizo;Kawamatsu
D:Ohm`,
ds:`S:Tanjiro Kamado~Protagonist;Nezuko Kamado~Protagonist / Emotional core;Muzan Kibutsuji~Main antagonist;Yoriichi Tsugikuni;Kokushibo~Antagonist;Akaza~Antagonist / Grey;Kyojuro Rengoku~Protagonist / Mentor;Giyu Tomioka~Grey / Mentor;Shinobu Kocho~Grey / Supporting;Tengen Uzui
A:Zenitsu Agatsuma~Supporting / Protagonist;Inosuke Hashibira~Supporting;Kanao Tsuyuri;Genya Shinazugawa;Sanemi Shinazugawa;Gyomei Himejima;Muichiro Tokito~Protagonist;Mitsuri Kanroji~Supporting;Obanai Iguro;Gyutaro;Daki;Douma;Hantengu;Gyokko;Nakime;Rui;Kaigaku;Tamayo;Yushiro;Kagaya Ubuyashiki
B:Sakonji Urokodaki;Jigoro Kuwajima;Kanae Kocho;Shinjuro Rengoku;Senjuro Rengoku;Aoi Kanzaki;Murata;Sabito;Makomo;Hotaru Haganezuka;Kozo Kanamori;Kotetsu;Sumiyoshi;Suyako;Uta;Tsutako Tomioka;Kie Kamado;Takeo Kamado;Hanako Kamado`,
jjk:`S:Yuji Itadori~Protagonist;Satoru Gojo~Protagonist / Grey;Yuta Okkotsu~Protagonist;Megumi Fushiguro~Protagonist;Ryomen Sukuna~Main antagonist;Suguru Geto~Antagonist / Grey;Kenjaku~Mastermind antagonist;Maki Zenin~Protagonist
A:Toji Fushiguro~Grey;Kento Nanami~Mentor;Nobara Kugisaki~Protagonist;Choso~Grey / Supporting;Aoi Todo;Kinji Hakari;Hiromi Higuruma;Mahito;Jogo;Hanami;Naobito Zenin;Naoya Zenin;Tengen;Mei Mei;Shoko Ieiri;Utahime Iori;Uraume
B:Panda;Toge Inumaki;Kasumi Miwa;Mai Zenin;Noritoshi Kamo;Kokichi Muta (Mechamaru);Takuma Ino;Atsuya Kusakabe;Masamichi Yaga;Miguel;Larue;Kirara Hoshi;Reggie Star;Takako Uro;Ryu Ishigori;Hajime Kashimo;Yorozu;Dagon;Eso;Kechizu`,
aot:`S:Eren Yeager~Protagonist / Grey;Armin Arlert~Protagonist / Strategist;Mikasa Ackerman~Protagonist;Levi Ackerman~Protagonist / Grey;Erwin Smith~Protagonist / Commander;Reiner Braun~Grey;Zeke Yeager~Grey / Antagonist;Historia Reiss~Political protagonist
A:Hange Zoe~Supporting / Strategist;Annie Leonhart~Grey;Jean Kirstein~Protagonist;Connie Springer;Sasha Blouse~Supporting;Ymir~Grey;Bertholdt Hoover~Antagonist;Porco Galliard;Pieck Finger;Gabi Braun;Falco Grice;Grisha Yeager;Kenny Ackermann;Floch Forster;Keith Shadis;Dot Pixis;Willy Tybur
B:Marco Bott;Rod Reiss;Frieda Reiss;Carla Yeager;Dina Fritz;Eren Kruger;Nile Dok;Petra Ral;Oluo Bozado;Eld Jinn;Gunther Schultz;Moblit Berner;Rico Brzenska;Hitch Dreyse;Marlo Freudenberg`,
nar:`S:Naruto Uzumaki~Protagonist;Sasuke Uchiha~Protagonist / Grey;Itachi Uchiha~Grey / Antagonist;Kakashi Hatake~Protagonist / Mentor;Madara Uchiha~Antagonist;Obito Uchiha~Grey / Antagonist;Nagato (Pain)~Antagonist / Grey;Jiraiya~Mentor / Protagonist;Minato Namikaze~Protagonist;Might Guy;Orochimaru~Antagonist / Grey;Shikamaru Nara~Strategist
A:Sakura Haruno~Protagonist;Gaara~Grey / Protagonist;Neji Hyuga~Grey / Protagonist;Rock Lee~Protagonist;Hinata Hyuga~Supporting;Tsunade~Mentor;Hashirama Senju;Tobirama Senju;Hiruzen Sarutobi;Kabuto Yakushi;Killer B~Supporting;Deidara;Sasori;Kisame Hoshigaki;Kakuzu;Hidan;Konan;Danzo Shimura;Sai;Yamato;Asuma Sarutobi;Kurenai Yuhi;Shino Aburame;Kiba Inuzuka;Choji Akimichi;Temari;Kankuro;Chiyo
B:Anko Mitarashi;Iruka Umino;Konohamaru Sarutobi;Shizune;Ebisu;Might Duy;Zabuza Momochi;Haku;Kimimaro;Jugo;Suigetsu Hozuki;Karin Uzumaki;Onoki;Mei Terumi;A (Fourth Raikage);Darui;Mifune;Hanzo;Yahiko;Fugaku Uchiha`
};
const CHARS=[],BY={};
for(const u in RAW){
  RAW[u].trim().split('\n').forEach(line=>{
    const t=line[0];
    line.slice(2).split(';').forEach(s=>{
      const [n,r]=s.split('~'); const name=n.trim();
      const c={id:u+':'+name.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,''),u,name,t,role:(r||'').trim(),base:PRICE[t]};
      if(!BY[c.id]){CHARS.push(c);BY[c.id]=c}
    });
  });
}
const ROLES=['Protagonist','Antagonist','Grey-shade character','Supporting character','Secondary protagonist'];
const COLORS=['#f5c451','#ff6b78','#4fd8a4','#6aa9ff','#c58bff','#ff9f43','#5fe0e0','#f58bd0','#a8d86b','#ffd0a1'];


function pool(cfg){return CHARS.filter(c=>cfg.unis.includes(c.u)&&cfg.tiers.includes(c.t))}
const api={UNI,PRICE,TIER_COL,TIER_RANK,CHARS,BY,ROLES,COLORS,pool};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.AuctionData=api;
})(typeof window!=='undefined'?window:globalThis);
