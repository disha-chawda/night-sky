// Tour content. Chains are Hipparcos numbers (or [ra,dec] J2000 degrees) joined to draw the highlighted figure.
const DEEP = [
  {id:'M31', name:'Andromeda Galaxy', at:[10.68,41.27], size:2.6, mag:3.4, gear:'Dark site or binoculars', text:'The nearest large galaxy to our own, about 2.5 million light-years away. It is the most distant thing most people ever see without a telescope.'},
  {id:'M42', name:'Orion Nebula', at:[83.82,-5.39], size:1.1, mag:4.0, gear:'Binoculars', text:'A cloud of gas about 1,340 light-years away where stars are forming now. It is lit from inside by a tight group of young stars called the Trapezium.'},
  {id:'M45', name:'Pleiades', at:[56.75,24.12], size:1.8, mag:1.6, gear:'Naked eye', text:'A young star cluster about 440 light-years away. Most people count six stars by eye; binoculars show dozens.'},
  {id:'M44', name:'Beehive Cluster', at:[130.05,19.62], size:1.4, mag:3.7, gear:'Binoculars', text:'A loose swarm of stars about 600 light-years away. From a dark place it looks like a small patch of mist.'},
  {id:'NGC 869', name:'Double Cluster', at:[34.95,57.14], size:.9, mag:3.8, gear:'Binoculars', text:'Two star clusters side by side, both about 7,500 light-years away.'},
  {id:'M13', name:'Hercules Cluster', at:[250.42,36.46], size:.4, mag:5.8, gear:'Binoculars or telescope', text:'A globular cluster: several hundred thousand old stars packed into a ball, about 22,000 light-years away.'},
  {id:'M7', name:'Ptolemy’s Cluster', at:[268.47,-34.79], size:1.2, mag:3.3, gear:'Naked eye', text:'A bright cluster near the scorpion’s sting, about 980 light-years away.'},
  {id:'M8', name:'Lagoon Nebula', at:[270.92,-24.38], size:1.1, mag:5.0, gear:'Binoculars', text:'A glowing star-forming cloud above the spout of the Sagittarius teapot.'},
  {id:'M22', name:'Sagittarius Cluster', at:[279.1,-23.9], size:.5, mag:5.1, gear:'Binoculars', text:'One of the nearest globular clusters, about 10,000 light-years away.'},
  {id:'NGC 5139', name:'Omega Centauri', at:[201.7,-47.48], size:.8, mag:3.9, gear:'Naked eye', text:'The largest globular cluster in the Milky Way, holding roughly ten million stars.'},
  {id:'NGC 104', name:'47 Tucanae', at:[6.02,-72.08], size:.6, mag:4.1, gear:'Naked eye', text:'A dense globular cluster that appears right beside the Small Magellanic Cloud but is far closer.'},
  {id:'LMC', name:'Large Magellanic Cloud', at:[80.9,-69.76], size:8, mag:.9, gear:'Dark site', text:'A small galaxy that orbits our own, about 160,000 light-years away.'},
  {id:'SMC', name:'Small Magellanic Cloud', at:[13.16,-72.8], size:4, mag:2.7, gear:'Dark site', text:'A dwarf galaxy about 200,000 light-years away.'},
  {id:'NGC 3372', name:'Carina Nebula', at:[161.26,-59.87], size:1.8, mag:3, gear:'Naked eye', text:'A star-forming region several times larger than the Orion Nebula. It holds the unstable giant star Eta Carinae.'}
];

const STAR_FACTS = {
  32349:'The brightest star in the night sky, mainly because it is close: 8.6 light-years.',
  30438:'The second-brightest star, a giant about 310 light-years away. Spacecraft use it to find their bearings.',
  69673:'An orange giant 37 light-years away, the brightest star in the northern half of the sky.',
  91262:'25 light-years away. Wobble in Earth’s axis will make it the north star again in about 12,000 years.',
  24608:'Four stars in two pairs, 43 light-years away, seen as one point.',
  24436:'A blue supergiant roughly 860 light-years away, far brighter in reality than Sirius.',
  37279:'A near neighbour at 11.5 light-years. Its name means “before the dog”, because it rises ahead of Sirius.',
  27989:'A red supergiant near the end of its life. In the Sun’s place it would swallow the orbit of Mars.',
  7588:'It spins so fast that it bulges far wider at its equator than through its poles.',
  97649:'17 light-years away, spinning once in about nine hours.',
  21421:'An orange giant 65 light-years away. It sits in front of the Hyades cluster but does not belong to it.',
  80763:'A red supergiant about 550 light-years away. Its name means “rival of Mars”, for its colour.',
  65474:'Two hot blue stars about 250 light-years away, orbiting each other every four days.',
  37826:'An orange giant 34 light-years away with a known planet.',
  113368:'25 light-years away and ringed by dusty debris.',
  102098:'A supergiant so luminous that it ranks among the brightest stars from well over a thousand light-years away.',
  49669:'About 79 light-years away. It lies almost exactly on the path the Moon and planets follow.',
  36850:'Six stars bound together, 51 light-years away, seen as one.',
  11767:'Within a degree of the sky’s north pole, so it barely moves all night. About 430 light-years away.',
  71683:'The nearest Sun-like star system, 4.4 light-years away.',
  65378:'Look closely: a fainter star, Alcor, sits right next to it. It is an old test of eyesight.'
};

const FIGURES = [
  {id:'orion', con:'Ori', title:'Orion', at:[83.8,-1], fov:42, w:10, gear:'Naked eye',
   lines:[[27989,26727,26311,25930,25336,27989],[26727,27366,24436,25930]],
   text:'Three stars in a short, straight row make the belt. Red Betelgeuse and blue-white Rigel sit on opposite sides of it. Compare them: Betelgeuse is cool and old, Rigel is hot and young.',
   find:'Look for the belt first. No other three bright stars line up so evenly.'},
  {id:'m42', con:'Ori', title:'Orion Nebula', at:[83.82,-5.39], fov:9, w:7.4, gear:'Binoculars', faint:1, after:'orion',
   text:'The middle “star” of Orion’s sword is not a star. It is a cloud of gas about 1,340 light-years away, where new stars are forming.',
   find:'From the belt, move a short way toward the hanging line of faint stars. The fuzzy one is the nebula.'},
  {id:'taurus', con:'Tau', title:'Aldebaran and the Pleiades', at:[62.5,20.5], fov:28, w:8.4, gear:'Naked eye',
   lines:[[21421,20894,20205,20455,20889]],
   text:'Orange Aldebaran marks the eye of Taurus, the bull, with a V of stars for its face. Nearby, the Pleiades look like a tiny, misty dipper. Most people count six stars there.',
   find:'Orion’s belt points to Aldebaran, and the same line carries on to the Pleiades.', alone:'Find the Pleiades first, a tight little knot of stars. Aldebaran is the bright orange star about a fist and a half away.'},
  {id:'sirius', con:'CMa', title:'Sirius and the Winter Triangle', at:[101,-1], fov:46, w:8, gear:'Naked eye',
   lines:[[32349,37279,27989,32349]],
   text:'Sirius is the brightest star in the night sky. When it is low, our air splits its light and it flashes red, blue and green. Procyon and Betelgeuse complete an almost equal-sided triangle.',
   find:'Follow Orion’s belt away from Aldebaran. It leads straight to Sirius.'},
  {id:'gemini', con:'Gem', title:'Gemini, the twins', at:[107,25], fov:36, w:6, gear:'Naked eye', lines:'Gem',
   text:'Castor and Pollux are the twins’ heads. Pollux is a little brighter and more golden. Castor looks like one star but is really six.',
   find:'Look for two bright stars close together, about three finger-widths apart at arm’s length.'},
  {id:'auriga', con:'Aur', title:'Capella', at:[83,41], fov:32, w:5, gear:'Naked eye', lines:'Aur',
   text:'Golden Capella is the third-brightest star in the northern half of the sky, after Arcturus and Vega. It is really four stars in two pairs, 43 light-years away.',
   find:'Capella is the brightest corner of a large, lopsided pentagon.'},
  {id:'leo', con:'Leo', title:'Leo, the lion', at:[163,17], fov:42, w:7.6, gear:'Naked eye', lines:[[49669,49583,50583,50335,48455,47908],[50583,54872,57632,54879,49669]],
   text:'A backwards question mark forms the lion’s head and mane, with Regulus as the dot. A triangle of stars to the east makes the hindquarters.',
   find:'Look for the hook of stars first, then drop down to bright Regulus.'},
  {id:'arcturus', con:'Boo', title:'Arc to Arcturus, on to Spica', at:[207,14], fov:72, w:8, gear:'Naked eye',
   lines:[[62956,65378,67301,69673,65474]],
   text:'The handle of the Big Dipper is a curve. Follow it outward to orange Arcturus, then carry on along the same sweep to blue-white Spica.',
   find:'Start at the Dipper’s handle and keep following the bend.'},
  {id:'triangle', con:'Lyr', title:'The Summer Triangle', at:[296,30], fov:56, w:9, gear:'Naked eye', lines:[[91262,102098,97649,91262]],
   text:'Vega, Deneb and Altair belong to three different constellations. Vega is brightest at 25 light-years. Deneb looks fainter only because it is well over fifty times farther away.',
   find:'Find Vega first, the brightest of the three. Of the other two, Deneb is closer to it in the sky.'},
  {id:'scorpius', con:'Sco', title:'Scorpius', at:[253,-32], fov:36, w:9, gear:'Naked eye', lines:'Sco',
   text:'One of the few constellations that looks like its name. Red Antares is the heart, and the tail curls down to a pair of stars at the sting.',
   find:'Look for a bright, clearly reddish star with a fainter one on either side.'},
  {id:'teapot', con:'Sgr', title:'The Teapot and the galaxy’s centre', at:[277,-28.5], fov:30, w:7, gear:'Naked eye', faint:1,
   lines:[[88635,90185,93506,93864,92855,92041,90496,89931,88635],[89931,90185],[92041,93506],[92041,89931]],
   text:'Eight stars of Sagittarius make a neat teapot. The centre of the Milky Way lies just off its spout, about 27,000 light-years away behind clouds of dust.',
   find:'From Antares, move east along the Milky Way to the teapot shape.'},
  {id:'pegasus', con:'Peg', title:'The Great Square of Pegasus', at:[2,24], fov:46, w:7, gear:'Naked eye', lines:[[113963,113881,677,1067,113963],[677,5447,9640]],
   text:'Four similar stars mark a large, nearly empty square, the body of the winged horse. A curved line of stars leaves one corner: that is Andromeda.',
   find:'Each side is about one and a half fists at arm’s length. Count the stars inside; seeing many means your sky is dark.'},
  {id:'m31', after:'pegasus', con:'And', title:'Andromeda Galaxy', at:[10.68,41.27], fov:20, w:8, gear:'Binoculars', faint:1, lines:[[677,3092,5447,4436,3881]],
   text:'This small smudge is a galaxy of about a trillion stars. The light reaching you left it about 2.5 million years ago.',
   find:'From Mirach, hop along two fainter stars. The smudge sits beside the second. Look slightly to one side of it; the edge of your eye sees faint light better.'},
  {id:'fomalhaut', con:'PsA', title:'Fomalhaut', at:[344.4,-29.6], fov:40, w:3.6, gear:'Naked eye',
   text:'This bright star stands almost alone in a dull part of the sky. It is 25 light-years away and circled by a wide ring of dust.',
   find:'Look for the only bright star in its region.'},
  {id:'crux', con:'Cru', title:'The Southern Cross', at:[195,-60], fov:34, w:9, gear:'Naked eye', lines:[[61084,60718],[62434,59747],[71683,68702]],
   text:'The smallest constellation, and one of the brightest. The two Pointers beside it are Alpha and Beta Centauri. Alpha is the nearest star system to the Sun, 4.4 light-years away.',
   find:'Use the Pointers to be sure you have the true cross. A larger, dimmer “false cross” lies nearby.'},
  {id:'lmc', con:'Dor', title:'Large Magellanic Cloud', at:[80.9,-69.76], fov:30, w:7, gear:'Dark site', faint:1,
   text:'It looks like a torn-off piece of the Milky Way, but it is a separate galaxy about 160,000 light-years away.',
   find:'Look for a pale patch wider than your fist, between Canopus and the south celestial pole.'},
  {id:'canopus', con:'Car', title:'Canopus', at:[96,-52.7], fov:44, w:5, gear:'Naked eye',
   text:'Only Sirius outshines Canopus. It is a giant star about 310 light-years away, and spacecraft use it to work out which way they are pointing.',
   find:'Find Sirius, then look about three and a half fists south.'}
];

const PLANETS = {
  Mercury:{color:'#d9cbb8', fov:40, gear:'Naked eye, low horizon', text:'Mercury never strays far from the Sun, so you only get it in twilight, low down. Many keen observers have seen it just a handful of times.'},
  Venus:{color:'#fff6dc', fov:44, gear:'Naked eye', text:'Venus outshines everything but the Sun and Moon. Thick cloud covers the whole planet and reflects most of the sunlight that hits it.'},
  Mars:{color:'#ff9a68', fov:40, gear:'Naked eye', text:'Its orange colour is iron-rich dust, close to rust. Mars brightens and fades far more than the other planets as its distance from us changes.'},
  Jupiter:{color:'#ffe9c8', fov:40, gear:'Naked eye; binoculars for the moons', text:'A steady, cream-white light, brighter than any star. Ordinary binoculars, held still, show up to four moons in a line. Galileo saw the same ones in 1610.'},
  Saturn:{color:'#f3dba4', fov:40, gear:'Naked eye; telescope for the rings', text:'A calm, yellowish point that hardly twinkles. Any small telescope shows the rings.'},
  Uranus:{color:'#b9e6e4', fov:14, gear:'Binoculars', text:'Just at the edge of what the eye can see. Binoculars show a faint blue-green point.'},
  Neptune:{color:'#9db8ff', fov:10, gear:'Telescope', text:'The farthest planet and the only one that can never be seen without help.'}
};

// Typical yearly peaks; each can shift by about a day.
const SHOWERS = [
  {name:'Quadrantids', m:1,d:3, at:[230,49.5], rate:'80 to 110', note:'The peak is sharp and lasts only a few hours.'},
  {name:'Lyrids', m:4,d:22, at:[271,34], rate:'about 18', note:'They come from Comet Thatcher.'},
  {name:'Eta Aquariids', m:5,d:6, at:[338,-1], rate:'about 50', note:'They are grains shed by Halley’s Comet.'},
  {name:'Southern Delta Aquariids', m:7,d:30, at:[340,-16], rate:'about 25', note:'They are faint, so a dark site matters.'},
  {name:'Perseids', m:8,d:12, at:[48,58], rate:'about 100', note:'They are fast and often leave glowing trails.'},
  {name:'Orionids', m:10,d:21, at:[95,16], rate:'about 20', note:'They are grains shed by Halley’s Comet.'},
  {name:'Leonids', m:11,d:17, at:[152,22], rate:'about 15', note:'They are among the fastest meteors of the year.'},
  {name:'Geminids', m:12,d:14, at:[112,33], rate:'about 150', note:'They come from an asteroid, Phaethon, rather than a comet.'},
  {name:'Ursids', m:12,d:22, at:[217,76], rate:'about 10', note:'They come from Comet Tuttle.'}
];

const CITIES = `Toronto|43.65|-79.38|America/Toronto
Ottawa|45.42|-75.70|America/Toronto
Montreal|45.50|-73.57|America/Toronto
Halifax|44.65|-63.58|America/Halifax
St. John’s|47.56|-52.71|America/St_Johns
Winnipeg|49.90|-97.14|America/Winnipeg
Regina|50.45|-104.62|America/Regina
Calgary|51.05|-114.07|America/Edmonton
Edmonton|53.55|-113.49|America/Edmonton
Vancouver|49.28|-123.12|America/Vancouver
New York|40.71|-74.01|America/New_York
Boston|42.36|-71.06|America/New_York
Miami|25.76|-80.19|America/New_York
Chicago|41.88|-87.63|America/Chicago
Houston|29.76|-95.37|America/Chicago
Denver|39.74|-104.99|America/Denver
Phoenix|33.45|-112.07|America/Phoenix
Los Angeles|34.05|-118.24|America/Los_Angeles
San Francisco|37.77|-122.42|America/Los_Angeles
Seattle|47.61|-122.33|America/Los_Angeles
Anchorage|61.22|-149.90|America/Anchorage
Honolulu|21.31|-157.86|Pacific/Honolulu
Mexico City|19.43|-99.13|America/Mexico_City
Bogotá|4.71|-74.07|America/Bogota
Lima|-12.05|-77.04|America/Lima
Santiago|-33.45|-70.67|America/Santiago
Buenos Aires|-34.60|-58.38|America/Argentina/Buenos_Aires
São Paulo|-23.55|-46.63|America/Sao_Paulo
Reykjavík|64.15|-21.94|Atlantic/Reykjavik
London|51.51|-0.13|Europe/London
Dublin|53.35|-6.26|Europe/Dublin
Lisbon|38.72|-9.14|Europe/Lisbon
Madrid|40.42|-3.70|Europe/Madrid
Paris|48.86|2.35|Europe/Paris
Amsterdam|52.37|4.90|Europe/Amsterdam
Brussels|50.85|4.35|Europe/Brussels
Zurich|47.38|8.54|Europe/Zurich
Rome|41.90|12.50|Europe/Rome
Berlin|52.52|13.41|Europe/Berlin
Vienna|48.21|16.37|Europe/Vienna
Prague|50.08|14.44|Europe/Prague
Warsaw|52.23|21.01|Europe/Warsaw
Copenhagen|55.68|12.57|Europe/Copenhagen
Oslo|59.91|10.75|Europe/Oslo
Stockholm|59.33|18.07|Europe/Stockholm
Helsinki|60.17|24.94|Europe/Helsinki
Tromsø|69.65|18.96|Europe/Oslo
Athens|37.98|23.73|Europe/Athens
Istanbul|41.01|28.98|Europe/Istanbul
Kyiv|50.45|30.52|Europe/Kyiv
Cairo|30.04|31.24|Africa/Cairo
Lagos|6.52|3.38|Africa/Lagos
Nairobi|-1.29|36.82|Africa/Nairobi
Johannesburg|-26.20|28.05|Africa/Johannesburg
Cape Town|-33.92|18.42|Africa/Johannesburg
Riyadh|24.71|46.68|Asia/Riyadh
Dubai|25.20|55.27|Asia/Dubai
Tehran|35.69|51.39|Asia/Tehran
Karachi|24.86|67.01|Asia/Karachi
Mumbai|19.08|72.88|Asia/Kolkata
Delhi|28.61|77.21|Asia/Kolkata
Ahmedabad|23.02|72.57|Asia/Kolkata
Bengaluru|12.97|77.59|Asia/Kolkata
Colombo|6.93|79.86|Asia/Colombo
Kathmandu|27.72|85.32|Asia/Kathmandu
Dhaka|23.81|90.41|Asia/Dhaka
Bangkok|13.76|100.50|Asia/Bangkok
Jakarta|-6.21|106.85|Asia/Jakarta
Singapore|1.35|103.82|Asia/Singapore
Kuala Lumpur|3.14|101.69|Asia/Kuala_Lumpur
Manila|14.60|120.98|Asia/Manila
Hong Kong|22.32|114.17|Asia/Hong_Kong
Taipei|25.03|121.57|Asia/Taipei
Shanghai|31.23|121.47|Asia/Shanghai
Beijing|39.90|116.41|Asia/Shanghai
Seoul|37.57|126.98|Asia/Seoul
Tokyo|35.68|139.69|Asia/Tokyo
Perth|-31.95|115.86|Australia/Perth
Brisbane|-27.47|153.03|Australia/Brisbane
Sydney|-33.87|151.21|Australia/Sydney
Melbourne|-37.81|144.96|Australia/Melbourne
Auckland|-36.85|174.76|Pacific/Auckland`.split('\n').map(l=>{const[name,lat,lon,tz]=l.split('|');return{name,lat:+lat,lon:+lon,tz}});
