// Append-only: journal records and photos refer to the numeric catalog index.
function atlasCatalog(){
  const entries=[];
  function add(kind,motion,form,coat,accent,name,cm,scale,regions,conservation,variant,habitat,fact){
    entries.push({kind,motion,name,cm,scale,regions:regions?regions.split(' '):undefined,
      conservation,variant,habitat,fact,build:()=>atlasModel(form,coat,accent)});
  }
  const mammal=(...args)=>add('land','wander',...args);
  const hopper=(...args)=>add('land','hop',...args);
  const grazer=(...args)=>add('land','graze',...args);
  const songbird=(...args)=>add('land','perch',...args);
  const shorebird=(...args)=>add('bird','perch',...args);
  const butterfly=(...args)=>add('land','flutter',...args);
  const fish=(...args)=>add('reef','cruise',...args);
  const star=(...args)=>add('pool','crawl',...args);
  const crab=(...args)=>add('pool','scuttle',...args);

  mammal('lion',0xd99a48,0x783c24,'Lion',230,1.94,'savanna','VU',
    'Chestnut mane','Open savanna','A lion’s deep roar helps members of a pride locate each other across open grassland.');
  mammal('cheetah',0xedb553,0x332530,'Cheetah',138,1.6,'savanna badlands','VU',
    'Black tear lines','Short grass','A cheetah swings its long tail to balance during sharp turns at speed.');
  mammal('leopard',0xd9dce5,0x505060,'Snow leopard',119,1.43,'alpine glacier','VU',
    'Smoke gray rosettes','High ridges','Its exceptionally long tail doubles as a warm scarf when it curls up to rest.');
  mammal('lynx',0xbc8251,0x302330,'Eurasian lynx',101,1.18,'taiga woodland alpine','LC',
    'Black ear tufts','Wooded slopes','Broad furry paws spread its weight over snow like a pair of snowshoes.');
  mammal('jaguar',0xeaa044,0x28172b,'Jaguar',175,1.65,'jungle wetland','NT',
    'Gold rosettes','Riverine forest','Jaguar rosettes often contain a small spot in the middle, unlike those of most leopards.');
  mammal('wolf',0x898b99,0x454557,'Gray wolf',135,1.52,'woodland taiga alpine tundra','LC',
    'Silver saddle','Forest edges','A wolf pack is usually a family, with older siblings helping to feed the pups.');
  mammal('painted',0xc4803e,0x332632,'African wild dog',99,1.24,'savanna','EN',
    'Painted coat','Savanna scrub','Each wild dog has a different pattern of dark, white and ochre patches.');
  mammal('maned',0xce5627,0x302333,'Maned wolf',128,1.44,'savanna meadow','NT',
    'Russet and black','Tall grass','Long dark legs let the maned wolf look over tall grass while scouting for food.');
  mammal('otter',0x704134,0xeac493,'North American river otter',107,1.08,'falls woodland wetland taiga','LC',
    'Cream chin','Stream banks','An otter can close its nostrils and ears underwater. Its whiskers sense passing prey.');
  mammal('badger',0x777681,0x242435,'European badger',76,1.04,'woodland meadow','LC',
    'Striped face','Woodland clearings','Several generations can share the same underground network of chambers, called a sett.');
  mammal('capybara',0xb97640,0x77412e,'Capybara',115,1.34,'wetland jungle','LC',
    'Cinnamon brown','Marsh edges','Its eyes, ears and nostrils sit high on its head, so most of its body can stay underwater.');
  hopper('squirrel',0xc45020,0xf48838,'Eurasian red squirrel',22,.72,'woodland taiga bamboo falls','LC',
    'Copper brush','Conifer groves','A red squirrel can rotate its hind feet to grip bark while descending a trunk headfirst.');
  hopper('chipmunk',0xbf7334,0x502f30,'Eastern chipmunk',25,.68,'woodland meadow falls','LC',
    'Striped back','Fallen logs','Expandable cheek pouches carry seeds to food chambers inside a burrow.');
  hopper('pika',0xab8671,0x714c42,'American pika',18,.67,'alpine volcano canyon','LC',
    'Gray cinnamon','Rock piles','Pikas dry grasses and flowers in little hay piles to eat during the winter.');
  hopper('hare',0xf2f6ff,0x404461,'Arctic hare',61,.95,'tundra glacier','LC',
    'Black-tipped ears','Snowfields','Shorter ears than many other hares help the Arctic hare conserve body heat.');

  grazer('moose',0x633d2f,0xd4a676,'Moose',270,2.12,'taiga wetland','LC',
    'Broad antlers','Boggy woods','A moose can submerge its whole head to pull up aquatic plants.');
  grazer('reindeer',0x926556,0xf6e3ba,'Reindeer',184,1.7,'tundra taiga glacier','VU',
    'Pale neck','Lichen fields','Both males and females can grow antlers. Wide hooves uncover lichens under snow.');
  grazer('ibex',0xb48354,0x69453b,'Alpine ibex',139,1.38,'alpine canyon volcano','LC',
    'Swept horns','Cliff ledges','Soft inner hoof pads grip stone while hard outer rims catch tiny ledges.');
  grazer('goat',0xf9f1da,0x41343a,'Mountain goat',151,1.4,'alpine glacier volcano','LC',
    'Shaggy ivory','Steep outcrops','Mountain goats keep their pointed horns throughout life, unlike deer that shed antlers.');
  grazer('bison',0x985c39,0x483031,'American bison',295,2.13,'meadow savanna','NT',
    'Dark shoulder hump','Grasslands','Muscles anchored to the shoulder hump power the head as it sweeps snow off grass.');
  grazer('muskox',0x4a3332,0xd7b68f,'Musk ox',219,1.85,'tundra glacier','LC',
    'Long chocolate coat','Arctic plains','A dense undercoat called qiviut traps warm air beneath the long guard hairs.');
  grazer('oryx',0xd8ad84,0x2e252d,'Gemsbok',195,1.62,'desert badlands savanna','LC',
    'Black face mask','Dry plains','Gemsbok dig up moisture-rich roots and tubers when surface water is scarce.');
  grazer('gazelle',0xe6a156,0x352331,'Thomson’s gazelle',92,1.14,'savanna desert','LC',
    'Dark flank stripe','Short grass','A high, stiff-legged leap with all four feet off the ground is called stotting.');
  grazer('boar',0x67504b,0x382a29,'Wild boar',135,1.34,'jungle bamboo woodland wetland','LC',
    'Bristled ridge','Forest floor','A tough disc at the end of the snout helps a boar root through soil for bulbs and insects.');
  grazer('yak',0x403741,0xb8a38a,'Wild yak',310,2.06,'alpine','VU',
    'Dark wool','High plateau','Large lungs help a wild yak breathe in the thin air of the Tibetan Plateau.');

  songbird('cardinal',0xeb3329,0x991831,'Northern cardinal',22,.8,'woodland falls meadow wetland','LC',
    'Scarlet crest','Brushy margins','Both female and male cardinals sing. A nesting female sometimes sings from the nest.');
  songbird('jay',0x3477de,0x253155,'Blue jay',28,.88,'taiga woodland falls','LC',
    'Blue crest','Oak stands','Jays bury acorns for later. Some forgotten acorns grow into new oak trees.');
  songbird('robin',0x8a6b48,0xff832e,'European robin',14,.68,'woodland meadow taiga','LC',
    'Orange bib','Low branches','Robins defend winter feeding territories with song, even during the colder months.');
  songbird('roller',0x36cecd,0xb473d8,'Lilac-breasted roller',37,.91,'savanna badlands','LC',
    'Lilac breast','Scattered trees','Its name comes from the rolling dives of its aerial display.');
  songbird('peacock',0x1354c6,0x008460,'Indian peafowl',185,1.21,'jungle bamboo','LC',
    'Emerald train','Forest margins','The long train is made of feathers that cover the base of the much shorter true tail.');
  shorebird('puffin',0x252137,0xff7c20,'Atlantic puffin',30,.86,'basalt kelp','VU',
    'Orange bill','Sea cliffs','Small spines inside its mouth hold fish while it catches more on the same dive.');
  shorebird('loon',0x17283a,0x188576,'Common loon',81,1.06,'moss kelp wells','LC',
    'Checkered back','Sheltered bays','Dense bones help a loon sink below the surface when diving for fish.');
  shorebird('spoonbill',0xff94b1,0xe53465,'Roseate spoonbill',84,1.18,'mangrove flats','LC',
    'Rose and coral','Shallow estuaries','A spoonbill sweeps its open bill sideways and snaps it shut when it touches prey.');
  shorebird('avocet',0xf9f3df,0xc5713e,'American avocet',46,1,'flats wells cove coral','LC',
    'Cinnamon hood','Tidal flats','Its slim bill curves upward, an unusual shape among shorebirds.');
  shorebird('stilt',0x202337,0xfc7381,'Black-necked stilt',37,.94,'mangrove rust flats','LC',
    'Long pink legs','Quiet shallows','Exceptionally long legs let this light shorebird forage in surprisingly deep water.');

  butterfly('morpho',0x168fff,0x5efffb,'Blue morpho',15,.84,'jungle bamboo','group',
    'Iridescent blue','Rainforest gaps','Tiny ridges on the wing scales reflect blue light. The underside is much less conspicuous.');
  butterfly('buckeye',0xa56640,0xf78523,'Common buckeye',6,.63,'badlands canyon desert meadow','unknown',
    'Violet eyespots','Sunny trails','Large eyespots can startle a bird long enough for the butterfly to escape.');
  butterfly('brimstone',0xe2ee43,0xff8d26,'Common brimstone',6,.67,'woodland meadow taiga','LC',
    'Lemon yellow','Woodland paths','The angular wings look like a veined leaf when held together at rest.');
  butterfly('swallowtail',0xffca2c,0x3587fa,'Eastern tiger swallowtail',12,.78,'falls wetland woodland meadow','unknown',
    'Tiger stripes','River clearings','Groups gather on damp ground to sip water containing dissolved minerals.');
  butterfly('peacockWing',0xde3525,0x4b80ff,'European peacock butterfly',6,.69,'meadow bamboo','LC',
    'Red eyespots','Flowering verges','Adults can spend winter tucked inside hollow trees and emerge on warm spring days.');

  fish('tang',0xffdf08,0xffad00,'Yellow tang',20,.67,'','LC',
    'Lemon yellow','Sunlit reef flats','A sharp white spine on each side of the tail is a defensive tool.');
  fish('angel',0xffaf18,0x2e62e5,'Regal angelfish',25,.79,'','LC',
    'Blue-edged bands','Coral ledges','Young regal angelfish have a false eyespot near the rear of the dorsal fin.');
  fish('threadfin',0xfff8df,0xffcd13,'Threadfin butterflyfish',23,.72,'','LC',
    'Trailing filament','Coral gardens','A long thread grows from the dorsal fin as this butterflyfish matures.');
  fish('blacktip',0x7d98a6,0x202239,'Blacktip reef shark',153,1.56,'','VU',
    'Black-tipped fins','Shallow reef channels','Young blacktip reef sharks often use sheltered shallows as nurseries.');
  fish('cardinalfish',0xdfeaf1,0x211f38,'Banggai cardinalfish',8,.52,'','EN',
    'Silver dots','Sheltered coral','The male shelters eggs in his mouth until the young fish are ready to swim away.');
  fish('mandarin',0x008f96,0xff7324,'Mandarin dragonet',7,.56,'','LC',
    'Blue labyrinth','Coral rubble','This fish has blue pigment cells, unlike many animals whose blue comes from reflected light.');

  star('sunflower',0xb5385f,0xff9c4e,'Sunflower sea star',68,.94,'kelp','CR',
    'Many orange arms','Cold kelp beds','An adult can have up to 24 arms and thousands of tube feet.');
  star('leather',0x863851,0xff8632,'Leather star',21,.69,'moss basalt cove','unknown',
    'Mottled orange','Rocky pools','Its smooth, leathery upper surface is very different from the rough spines of an ochre star.');
  crab('lined',0x205b57,0x8dd57a,'Lined shore crab',5,.48,'rust moss caves flats','unknown',
    'Green stripes','Rock cracks','Rows of fine ridges cross its shell, and its flattened body fits into narrow cracks.');
  crab('sally',0xee4822,0x29ccec,'Sally Lightfoot crab',9,.64,'basalt coral','unknown',
    'Scarlet and blue','Splash zone','Dark juveniles blend into volcanic rocks. Bright red and blue emerge as they grow.');
  return entries;
}
