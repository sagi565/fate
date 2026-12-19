// Common-English familiarity table. Thousands of ordinary words, stored as
// space-separated bands so ordinary names (Table, Running, Purple) get realistic
// classicness / aura / quality even though nobody curated them by hand.
// Band 1 = most familiar. Curated lexicon entries always win over these.

/** Concrete nouns — things you can touch. */
export const NOUNS_CONCRETE: string[] = [
  // band 1
  `house home door window room wall floor roof car bus road street city town village water food tree flower
   book paper pen phone computer table chair bed desk bag box cup glass bottle plate bowl kitchen bathroom
   garden park school church hospital shop store market bank office hotel restaurant farm field river lake
   beach island hill mountain forest sky sun moon star rain snow ice fire stone rock sand dog cat bird fish
   horse cow pig sheep chicken mouse bear lion tiger wolf fox rabbit monkey apple banana orange bread cake
   egg milk cheese meat rice tea coffee shirt shoe hat coat dress jacket ring watch clock key money coin
   game ball toy doll picture photo camera radio music song movie television light lamp candle fireplace
   train plane ship boat bike truck engine wheel gun sword knife bomb heart hand head face eye ear nose
   mouth tooth hair arm leg foot finger body blood bone skin baby child boy girl man woman king queen
   friend family mother father brother sister teacher doctor police soldier student`,
  // band 2
  `pillow blanket sofa couch carpet curtain mirror shelf drawer cabinet closet basket bucket ladder rope
   chain hammer nail screw tool brush comb towel soap sponge bucket broom mop candle lantern torch lighter
   match pencil crayon marker eraser ruler scissors tape glue envelope stamp letter card ticket map flag
   badge medal trophy crown throne castle tower bridge tunnel gate fence wall path trail track station
   airport harbor port dock garage attic basement cellar barn stable tent cabin cottage palace temple
   museum library theater cinema stadium arena circus zoo gym pool playground cafe bakery bar pub
   jungle desert valley canyon cave cliff volcano ocean sea wave tide shore coast bay reef swamp marsh
   meadow pond spring stream waterfall glacier iceberg cloud storm thunder lightning wind breeze fog mist
   rainbow sunset sunrise dawn dusk night morning evening noon midnight winter summer autumn spring
   leaf branch root seed grass bush vine moss mushroom rose lily tulip daisy oak pine maple palm cactus
   lemon lime grape cherry peach pear plum melon berry strawberry potato tomato carrot onion garlic corn
   bean pea nut cookie candy chocolate honey sugar salt pepper butter soup salad sandwich pizza burger
   pasta noodle sushi taco pie donut muffin pancake waffle cereal juice soda wine beer water`,
  // band 3
  `spoon fork plate saucer kettle teapot jar lid cork funnel sieve ladle whisk spatula skillet oven stove
   fridge freezer toaster blender microwave sink faucet pipe drain tile brick plank beam pillar column
   arch dome spire chimney porch balcony terrace patio deck yard lawn hedge gravel pebble boulder
   crystal gem jewel pearl diamond ruby emerald sapphire gold silver copper iron steel tin lead brass
   bronze marble granite clay mud dust ash smoke steam vapor bubble foam spark ember flame blaze
   wire cable plug socket battery bulb switch button lever handle knob hinge latch lock bolt
   helmet armor shield spear bow arrow axe dagger whip club cannon rifle pistol bullet arrowhead
   saddle harness collar leash cage nest hive web shell feather fur wool silk cotton leather velvet
   scarf glove mitten sock boot sandal slipper belt buckle button zipper pocket sleeve collar cape cloak
   robe gown apron uniform costume mask wig crown tiara necklace bracelet earring brooch locket
   anchor compass telescope microscope lens magnet globe atlas scroll parchment quill ink canvas
   easel statue sculpture fountain monument obelisk pyramid tomb grave coffin skull skeleton
   puppet kite balloon yoyo marble dice puzzle chess domino rattle whistle drum flute harp violin
   guitar piano trumpet horn bell gong cymbal banjo cello organ tuba harmonica accordion`,
  // band 4
  `thimble spindle loom anvil bellows forge kiln crucible cauldron chalice goblet flask vial beaker
   tankard flagon decanter urn vase pitcher ewer basin trough barrel keg crate chest coffer satchel
   pouch purse wallet briefcase suitcase trunk backpack knapsack quiver scabbard sheath holster
   gauntlet bracer greave visor plume pennant banner standard emblem crest sigil seal signet
   lantern sconce chandelier candelabra wick tinder flint kindling log timber lumber sawdust
   shovel spade rake hoe pitchfork scythe sickle plow plough sledge sled sleigh wagon cart carriage
   chariot raft canoe kayak yacht ferry galleon frigate schooner submarine zeppelin blimp glider
   rocket satellite antenna radar sonar turbine piston gear cog spring sprocket pulley crank
   lighthouse windmill watermill mill quarry mine forge foundry factory warehouse workshop studio
   cathedral chapel abbey monastery convent shrine altar pulpit pew steeple belfry crypt catacomb
   dungeon prison cell vault armory barracks fort fortress citadel keep rampart moat drawbridge
   courtyard plaza square avenue boulevard alley lane highway freeway sidewalk crosswalk`,
  // band 5 — everyday long tail
  `airplane alarm album alley ambulance angle ankle apartment apron aquarium arcade armchair attic avenue
   backyard badge bakery balcony bandage banner barrel baseball basin bathtub battery beard bedroom
   bench beret bicycle billboard binder biscuit blade blanket blender blizzard blouse bookcase bookmark
   boot bouquet bracelet bracket brick briefcase broom bubble bucket buckle bulldozer bumper bunker
   burner bush butter cabin cable cafeteria calendar camel camp campus canal candy canoe canvas cap
   cape caravan cardboard carpet carriage carton cartoon cash casket catalog cathedral ceiling cellar
   cement chalk chamber channel chapel charger chimney chin chisel chord cigar cinema circle classroom
   cliff closet clothes clover coach coal coast collar comb comet comic compass concrete cookie corner
   corridor costume cottage couch counter court cradle crane crate crayon cream crib crossing crow
   crowd crumb crust cube cupboard curtain cushion dashboard dentist desert diamond diary dice dinner
   dish doorbell doorway dough dragonfly drawer dresser driveway drum dumpster dune duster eagle
   earring easel elbow elevator email engine envelope eraser escalator fabric factory fan faucet fence
   ferry fiddle file film filter fingernail flashlight flask fleet flipper float flour flute folder
   footprint forehead fork fountain frame freezer fridge frost fudge furnace gadget gallery garage
   gasoline gazebo gear gem gift glacier glove glue goggles gown granite grater gravel greenhouse
   grill grocery guitar gutter hairbrush hallway hammer hamper handbag handle hanger harbor harness
   hatch headlight hedge helicopter highway hinge hockey hood hook hoop hose hut icicle igloo inbox
   iron island jacket jar jeans jeep jelly jet jigsaw jug jungle kayak kettle keyboard kiosk kitchen
   kite knob knot label ladder ladle lamp lantern laptop latch laundry lawn leash ledge lemonade lens
   lettuce library lid lighthouse limousine linen lipstick locker loft lollipop lumber magazine
   mailbox mansion marble mattress meadow medal menu microphone milkshake mitten mixer monitor mop
   motel motor mug mural museum napkin necklace needle nest net newspaper notebook nugget oar office
   orchard oven overalls paddle padlock pail paintbrush pajamas palette pamphlet pantry parachute
   parade parcel parka passport pasture patio pavement pebble pedal pencil pendant pepper piano
   pickle picnic pier pillar pinecone pipe pitcher pizza plank planet plaster platform playground
   plaza pliers plum pocket podium pole pond popcorn porch postcard poster pot pouch powder printer
   prism pudding puddle pump pupil purse puzzle pyramid quilt racket radiator raft railing raincoat
   ramp razor receipt recliner record refrigerator remote ribbon riverbank robe rocket rooftop rug
   ruler sack saddle sailboat salad sandal sandcastle satchel saucer sausage scaffold scale scanner
   scarecrow scooter scrapbook screen sculpture seashell seatbelt shampoo shed shelf shelter shovel
   shower shutter sidewalk sign signal silverware sink skateboard skillet skyscraper sled sleeve
   slide slipper smartphone snack sneaker snowflake soap sofa spatula speaker spinach sponge spool
   spotlight sprinkler squash stadium stage stairs stapler statue steeple stereo stool stove straw
   stroller submarine subway suitcase sundae sunglasses sunroof supermarket sweater syrup tablet
   tambourine tank tap tapestry teapot telescope tent terrace thermos thermometer thimble ticket tile
   tissue toaster toilet tongs toolbox toothbrush toothpaste tornado towel tractor traffic trailer
   trampoline tray treadmill trolley trophy truck trumpet tub tunnel turnip tuxedo umbrella uniform
   vacuum van vase vault vest violin volcano wagon wallet wardrobe warehouse washcloth watermelon
   wheelbarrow whistle wig windmill windowsill wreath wrench yacht yard yarn zipper`,
];

/** Abstract nouns — ideas, states, activities. */
export const NOUNS_ABSTRACT: string[] = [
  `time year day week month life world way thing work idea fact story news word name number part place
   case point problem question answer reason result change end start group team game sport art music
   power money love war peace hope fear dream luck truth help care fun joy pain death birth age health
   history future past present nature science magic mind spirit soul heart sense feeling memory`,
  `adventure journey quest mission task duty honor glory fame pride shame guilt anger rage fury grief
   sorrow sadness happiness kindness mercy grace faith trust doubt chance fate destiny fortune victory
   defeat battle fight attack defense escape rescue danger risk mystery secret silence noise sound voice
   echo whisper shout scream laughter smile tear kiss hug touch taste smell sight vision dream nightmare
   wisdom knowledge skill talent strength speed balance focus patience courage freedom justice order
   chaos harmony rhythm melody beauty style fashion culture language legend myth tale poem riddle joke`,
  `ambition curiosity loyalty betrayal revenge vengeance redemption salvation sacrifice temptation
   desire passion obsession madness sanity clarity serenity solitude loneliness nostalgia melancholy
   euphoria ecstasy bliss agony despair misery anguish torment terror horror dread panic anxiety
   confidence arrogance humility modesty vanity greed envy jealousy lust gluttony sloth wrath
   charity generosity compassion empathy sympathy gratitude forgiveness apology promise oath vow
   prophecy omen sign symbol miracle wonder marvel spectacle illusion mirage reflection shadow`,
  `algebra geometry calculus physics chemistry biology astronomy geology philosophy theology psychology
   economics politics democracy monarchy anarchy tyranny empire republic kingdom nation country
   government parliament senate council committee congress election vote law rule crime punishment
   therapy analysis diagnosis surgery medicine remedy cure disease illness fever plague virus
   document report record archive library catalogue index summary analyst therapist specialist`,
  `ability absence access accident account achievement action activity addition address advantage
   advice affair agreement aim alarm amount anniversary announcement appeal appearance approach area
   argument arrangement arrival article aspect assignment assistance attempt attention attitude audience
   authority awareness background baggage bargain basis behavior belief benefit birthday blame boredom
   breakfast breath budget business campaign capacity career category celebration ceremony challenge
   championship character charm choice circumstance claim class climate collection comfort comment
   commerce communication community comparison competition complaint concept concern conclusion
   condition conference confusion connection consequence content contest context contract control
   conversation cost courage craft creation credit criticism curiosity custom damage deal debate
   decision degree delay delight delivery demand departure deposit depth description design detail
   development difference difficulty dinner direction disaster discipline discount discovery discussion
   distance distribution division drama economy edge education effect effort election emergency
   emphasis employment energy engagement entertainment enthusiasm entrance environment episode equipment
   error estate event evidence examination example excitement exercise exhibition existence expansion
   experience experiment expert explanation expression extent failure faith fashion feature feedback
   festival fiction finance flight flow focus force formula foundation fragment friendship function
   funeral gathering generation gesture goal gossip government grade gravity growth guidance habit
   heritage holiday homework horizon humor hunger identity image imagination impact importance
   impression improvement incident income independence industry influence information initiative
   injury innovation inquiry insight inspection inspiration instance instinct instruction insurance
   intelligence intention interest interview introduction invention investigation invitation issue
   journal judgment junction knowledge labor landscape launch lecture leisure lesson level liberty
   license limit literature logic loss lunch maintenance management manner marriage material matter
   meal meaning measure medicine meeting membership memory mention merit message method midnight
   minute mission mistake mixture mode moment mood morale motion motive movement nation necessity
   negotiation network noise notice novel objective obligation observation occasion offer opinion
   opportunity opposition option origin outcome outline output pace package pair parade passage
   patience pattern payment penalty perception performance period permission personality perspective
   phase phenomenon philosophy phrase picnic pleasure plenty plot policy portion position possibility
   potential poverty practice praise preference preparation presence pressure price principle priority
   privacy procedure process production profession profit progress project proof property proposal
   prospect protection protest purpose quality quantity quarrel rate reaction reality recipe
   recognition recovery reduction reference reform region relation relationship relief religion
   remark reputation request research reserve resistance resolution resource response responsibility
   rest restriction retirement return revenue review reward rhythm role romance routine safety
   salary sale scale scandal scene schedule scheme scope score season section security selection
   sensation sentence sequence series service session setting shape share shift shortage signal
   significance situation sketch solution source space speech spirit standard statement status
   strategy strength stress structure struggle style subject substance success suggestion summary
   supply support surface surprise survey suspicion symptom system talent target taste technique
   technology temper tendency tension term territory theme theory thought threat tone topic total
   tour tradition tragedy transition transport trend trial trick triumph trouble trust tune union
   unit universe usage vacation value variety version victim view violence virtue visit volume
   warning wealth weather wedding weight welfare width willingness wit worth youth zone`,
];

/** Adjectives & descriptors. */
export const ADJS: string[] = [
  `good bad big small long short high low old new young great little hot cold warm cool fast slow
   happy sad angry funny nice kind mean rich poor easy hard soft strong weak dark bright light heavy
   clean dirty full empty open closed free busy quiet loud sweet bitter sour salty fresh real true
   red blue green yellow black white pink purple orange brown gray grey golden silver`,
  `brave bold calm wild proud shy smart clever wise silly crazy lazy lucky strange weird odd rare
   common simple fancy plain pretty ugly cute lovely beautiful handsome tall huge tiny giant mighty
   gentle fierce savage cruel evil holy sacred dead alive broken lost hidden secret silent swift
   quick rapid sharp blunt smooth rough sticky shiny dusty rusty frozen burning electric magnetic
   ancient modern eternal final perfect pure royal noble humble grand epic legendary mystic magical`,
  `crimson scarlet azure indigo violet ivory ebony amber emerald jade cobalt teal turquoise maroon
   lavender lilac magenta beige tan bronze copper platinum chrome neon pastel vivid pale ashen
   sinister wicked vile cursed haunted blessed divine celestial infernal abyssal arcane eldritch
   radiant brilliant luminous gloomy grim dire dread fearless reckless restless endless timeless
   nameless faceless heartless soulless hopeless ruthless merciless boundless limitless deathless`,
  `able absent active actual afraid alert amazing ambitious ample anxious appropriate aware awful
   bare basic bitter blank bored brief brilliant broad busy capable careful careless casual central
   certain cheap cheerful chief chilly civil classic clear clumsy coastal colorful comfortable
   complete complex confident constant cozy creative curious current damp daring dear decent deep
   delicate delightful dense desperate digital direct distant dizzy double drowsy dry dull eager
   early elegant elastic electric elite eminent enormous entire equal essential even exact excellent
   exotic expert extra extreme faint fair faithful false familiar famous fancy fatal favorite fine
   firm flat flexible fluffy fond formal former fortunate fragile frank frantic friendly frosty
   fuzzy general generous genuine giddy glad global glossy glorious graceful gradual grateful greasy
   greedy grumpy guilty handy harsh healthy helpful helpless hilarious hollow honest hopeful horrible
   humble hungry icy ideal idle ill illegal immense important impossible incredible innocent intense
   jolly joyful junior keen kind large late legal liquid lively local lonely loose loyal lucky lunar
   magnificent major marvelous massive mature meek mellow mental merry messy mild minor minute
   miserable modest moist moral muddy narrow nasty native natural naughty neat nervous neutral nimble
   normal notable novel numb obvious official only optimal orange ordinary organic original outer
   pale patient peaceful perfect personal petite plain playful pleasant plump polite popular
   positive potent precious precise pretty prime private probable profound prompt proper public
   puny pure quaint quirky radical random rapid rare raw ready rebel recent regular relevant remote
   rigid ripe robust romantic rotten rough round rowdy rude rural rusty safe sandy scarce secure
   select senior sensible serious severe shabby shallow shiny short sick silky simple sincere single
   skinny sleek slender slim slight slippery sloppy smooth snappy sneaky snug sober solar solid
   sophisticated sore spare sparkling special speedy spiky splendid spotless square stable stale
   steady steep sticky stiff stormy stout straight strict striking stubborn sturdy subtle sudden
   sunny superb supreme sure swift tame tart tender tense terrible thankful thick thin thirsty
   thorough tidy tight timid tired total tough tragic tremendous tricky trusty typical ultimate
   unique united unusual upset urban useful useless usual vague valid vast verbal vibrant vigilant
   violent virtual visible vital vivid warm wary weary wet whole wide willing windy witty wonderful
   wooden worried worthy young zany zealous`,
];

/** Verbs and verb-like words (gerunds are recognised by morphology). */
export const VERBS: string[] = [
  `run walk jump fly swim climb fall rise sit stand sleep wake eat drink cook play sing dance fight
   win lose kill die live love hate see look watch hear listen speak talk say tell read write draw paint
   build break make take give get go come stay leave move stop start open close push pull throw catch
   kick hit punch shoot strike cut burn freeze melt grow shine glow fade hide seek find search hunt`,
  `chase escape rescue save protect guard defend attack destroy create forge craft brew bake roast
   grill fry boil steam smash crush slash stab pierce slice shatter crash bash blast explode erupt
   whisper shout scream roar howl growl bark meow purr hiss sing hum whistle laugh smile cry weep
   dream wish hope pray believe trust doubt fear dare risk gamble bet steal rob loot raid conquer
   rule reign command lead follow obey serve teach learn study think wonder wander roam drift travel`,
  `dash sprint rush hurry zoom glide soar dive plunge sink float drift spin twist turn flip roll
   slide slip skip hop leap bounce vault tumble stumble crawl sneak creep lurk prowl stalk ambush
   bite chew swallow devour feast starve hunger thirst bleed heal mend cure revive resurrect awaken
   summon banish curse bless enchant charm hex bind seal unleash ignite kindle smolder scorch sear`,
  `accept achieve add admire admit adopt advise afford agree allow amuse announce annoy answer apologize
   appear apply approve argue arrange arrive ask attach attend avoid bathe beg behave belong bless
   blink boast borrow bounce bow breathe brush bump buzz calculate call camp care carry carve cause
   challenge change charge chase cheat check cheer choke chop clap clean clear clip coach collect
   comb command compare compete complain concentrate confess connect consider contain continue copy
   correct cough count cover crack cross crowd cure cycle dance decide decorate delay deliver depend
   describe deserve destroy develop disagree disappear discover dislike divide doubt drag drain dress
   drip drop drown dry dust earn educate embarrass employ empty encourage end enjoy enter entertain
   escape examine excite excuse exercise exist expand expect explain explode extend face fail fancy
   fasten fax fear fence fetch file fill film fire fit fix flap flash float flood flow flower fold
   follow force form found frame frighten fry gather gaze glow glue grab grate grease greet grin grip
   groan guarantee guard guess guide hammer hand handle hang happen harm hate haunt head heal heap
   help hook hop hope hover hug hum hunt hurry identify ignore imagine impress improve include
   increase influence inform inject injure instruct intend interest interrupt introduce invent invite
   irritate itch jail jam jog join joke judge juggle kneel knit knock knot label land last laugh
   launch learn level license lick lie lighten like list listen live load lock long look love manage
   march mark marry match mate matter measure melt memorize mend milk mine miss mix moan moor mourn
   move muddle mug multiply murder nail name need nest nod note notice number obey object observe
   obtain occur offend offer open order overflow owe own pack paddle paint park part pass pause peck
   pedal peel peep perform permit phone pick pinch pine place plan plant play please plug point
   poke polish pop possess post pour practice pray preach precede prefer prepare present preserve
   press pretend prevent prick print produce program promise protect provide pull pump punch
   puncture punish push question queue race radiate rain raise reach realize receive recognize
   record reduce reflect refuse regret reign reject rejoice relax release rely remain remember
   remind remove repair repeat replace reply report reproduce request rescue retire return rhyme
   rinse risk rob rock rot rub ruin rule rush sack sail satisfy saw scare scatter scold scorch
   scrape scratch scream screw scribble scrub seal search separate serve settle shade share shave
   shelter shiver shock shop shrug sigh sign signal sin sip ski skip slap sleep slip slow smash
   smell smile smoke snatch sneeze sniff snore snow soak soothe sound spare spark sparkle spell
   spill spoil spot spray sprout squash squeak squeal squeeze stain stamp stare start stay steer
   step stir stitch store strap strengthen stretch strip stroke stuff subtract succeed suck suffer
   suggest suit supply support suppose surprise surround suspect suspend switch talk tame tap
   taste tease telephone tempt terrify test thank thaw tick tickle tie time tip tire touch tour tow
   trace trade train transport trap travel treat tremble trick trip trot trouble trust try tug
   tumble turn twist type undress unfasten unite unlock unpack untidy use vanish visit wail wait
   walk wander want warm warn wash waste watch water wave weigh welcome whine whip whirl whisper
   whistle wink wipe wish wobble wonder work worry wrap wreck wrestle wriggle yawn yell zip zoom`,
];

/** Everyday words that are neither vivid nouns nor adjectives (function words, adverbs, misc). */
export const MISC_WORDS: string[] = [
  `about above after again against all almost alone along also always among another any around away
   back because before behind below beneath beside between beyond both but down during each either
   else enough even ever every far few first from here how into just last later least less like
   many maybe more most much near never next none not now often once only other over own perhaps
   quite rather same since some soon still such than that then there these they this those though
   through thus today together tomorrow too toward under until upon very what when where which while
   who whom whose why with within without yes yesterday yet you your our their his her its mine
   ours yours hello goodbye please thanks sorry okay yeah nope wow oops hey`,
];

/** Extra real words kept in the dictionary so segmentation never mis-splits them. */
export const SAFE_WORDS = `
  pussycat pussywillow cockatoo cockroach cockpit cocktail cockney cocky hitchcock peacock woodcock
  dickens mobydick cumulus cucumber cumming document scunthorpe sussex essex middlesex sextant sexton
  analyst analysis analog canal banal therapist therapists grape grapes drape escape scrape
  shitake shiitake assassin assassins bassist classic class glass grass mass pass bass brass
  penistone torpedo titmouse titan titanic arsenal button buttress butter hello shell
  `;
