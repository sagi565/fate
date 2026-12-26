// Personal names by how early they get claimed. Names are unique in Fate, so a name
// everybody knows ("Maya", "David") is a prize; a known but less universal one is a
// good catch; a rarer real name still beats anything invented.
//
// Every list mixes cultures on purpose: no language is "the default" and a name is
// never ranked down for being foreign to English. The names in names.ts that are not
// listed here belong to the middle level (KNOWN).

/** Timeless names, known in many countries. */
export const NAMES_CLASSIC = `
  maya adam eve david daniel sarah sara michael noah leo sofia sophia alexander alexandra anna maria
  john james robert william thomas joseph george charles henry peter paul jack max sam ben tom luke mark
  jacob isaac abraham moses moshe samuel solomon benjamin jonathan gabriel raphael simon elijah joshua
  emma olivia mia ella lily luna victoria elizabeth alice julia diana laura rachel rebecca leah hannah
  naomi ruth miriam esther eva helen catherine isabella charlotte lucy nina clara sophie amy kate jane mary
  lucas oscar victor martin anton nicholas andrew anthony christopher philip richard edward arthur louis
  muhammad mohammed mohammad ahmed ali omar hassan yusuf ibrahim fatima aisha layla leila yasmin
  jose juan carlos antonio pablo diego marco lucia carmen elena sofia ana isabel valentina
  ivan boris natasha olga tatiana vladimir igor alexei anastasia
  yuki sakura akira kenji hiro hana ren ming chen mei lin wei
  arjun priya krishna maya anita raj amir kai noa ariel freya erik lars astrid
`;

/** Well known names, common in at least one large language or country. */
export const NAMES_KNOWN = `
  ofir omer itay itai idan eitan ethan yael tamar shira avi lior guy gal amit nadav yonatan yoav yair
  roni ronit rina dana dani dalia michal hila hadar inbar adi noga liat orly sivan sagi sagiv eyal elad
  oren ori uri tal ron ran asaf assaf gilad gil alon ofer ohad shai shay tomer matan barak ariel
  itamar nir niv dvir aviv dror erez boaz gideon ezra nathan natan shimon shlomo yaakov yosef yossi
  yitzhak avraham aharon aaron chaim haim meir menachem eliyahu eli ilan ilana galit einat keren
  meital moran maayan ayala ayelet talia talya batya rivka shoshana avigail zohar shahar rotem
  gili lihi romi yuval daniella ido uriel raz roi roy bar shir stav noam nitzan karin orna
  yotam nitai lavi hallel neri naveh benaya alona yaara aryeh
  mahmoud osama tarek rayan ayan yara leilani oleksandr maksym bohdan thais iker aitor xiulan
  khalid khaled samir sami tariq rashid jamal kamal karim nabil faisal hamza bilal idris zayn zain
  malik salim saleh said saeed walid hakim jamil rami ziad nadia amina amira salma zainab zaynab mariam
  maryam samira noor nour huda rania dina lina farah hala jana dalal rima layan
  amara zuri kwame kofi kwesi ama abena akua chidi emeka ngozi chioma ade femi tunde sade aba
  thabo sipho themba nandi zola lerato amani jabari imani zara nia ayana malaika juma baraka
  arya aditya aryan ishaan kabir rahul rohit ravi sanjay vijay ajay anil sunil deepak amit vikram
  kavya diya isha pooja neha anjali lakshmi meera mira nisha asha usha rekha sunita kiran riya aarav
  anaya ananya saanvi tara maya devi gita sita veer dev
  haruki haruto takeshi satoshi kazuki daiki yuta sora ryo ryu shin jun kaito makoto naoki
  tomoko yoko keiko aiko emi miki miku rika mika ayumi haruka misaki nanami rina kaori
  jia jing ling xin yan fang hong li ping wen yun hao jie jun feng lei tao long yang bao
  jisoo jimin minho minjun seojun hyun yuna mina sora eunji jiwoo hana taeyang jihoon
  linh minh anh thanh huong lan mai nam tuan hung nguyen putri dewi budi agus rizal siti ayu
  joao pedro tiago thiago miguel rafael gustavo felipe bruno caio leonardo lorenzo matteo mateo
  santiago sebastian nicolas andres alejandro javier fernando ricardo eduardo enrique francisco
  paco pepe manolo ignacio joaquin emilio julio cesar hector ramon raul ruben sergio alvaro
  camila gabriela mariana daniela paola rosario dolores pilar ines beatriz catalina ximena jimena
  giovanni giuseppe francesco alessandro luca paolo stefano roberto salvatore vincenzo angelo gianni
  giulia chiara francesca martina giorgia bianca silvia federica alessia paola
  pierre jacques jean francois antoine michel marcel andre claude luc remi theo mathieu etienne
  camille chloe manon ines juliette margot amelie colette simone celine brigitte elodie
  hans klaus fritz otto karl stefan heinrich wolfgang jurgen dieter helmut johannes lukas felix
  greta heidi anja ute lena lotte frieda ingrid sabine petra monika
  sven olaf bjorn magnus anders nils gustav axel leif ragnar harald knut mikkel soren jonas
  sigrid linnea elsa maja ebba saga signe karin annika
  dmitri sergei nikolai yuri mikhail andrei oleg pavel maxim artem kirill ruslan bogdan taras
  svetlana irina katya ekaterina ksenia daria dasha sasha masha misha nastya vera ludmila galina
  jakub jan piotr pawel tomasz marek wojtek kasia zofia ania milos milan goran luka nikola marko
  dragan zoran jelena milica vesna mila petar stefan
  dimitri dimitris nikos yannis giorgos kostas stavros eleni katerina despina
  mehmet mustafa emre can cem deniz elif zeynep ayse fatma yusuf kerem burak selin aylin leyla
  reza hossein mehdi dariush cyrus farhad shirin parisa nasrin roya soraya
  andreea ioana mihai radu vlad laszlo attila istvan zsofia aino mikko matti
  sean seamus liam conor connor declan aidan niamh saoirse siobhan aoife fiona duncan angus ewan
  rhys owen gareth dylan megan bronwyn
  nolan mateo maverick ezekiel zoe zoey aubrey piper quinn reese skye summer autumn
  delilah josephine genevieve vivian vivienne eliza elise eloise esme phoebe daphne iris
  marcus julian adrian damian fabian dominic xavier tobias elias silas micah caleb jonah
  tobi toby zack zach jake luca nate alex alexa alexis andy drew chad brad greg jeff phil rick rob
  ricky mikey joey joel kurt kirk neil ned ted fred frank hank wade troy trent travis trevor
  abby abbie gabby maddie sadie hailey haley kaylee kylie kendall kim kimmy jess jessie beth liz lizzie
  becca tina tanya tara tracy wendy vanessa veronica monica erica erika bonnie connie cindy sandy
`;

/** Real names that fewer people would race for: rarer, regional or short forms. */
export const NAMES_RARE = `
  maia myah myra mayan yarden yarin yahel yali yaniv yanai yiftach yigal yogev yochai yuli yula
  oded ofri ofek omri or orel oriya osher oz paz peleg pini rafi reut rona sapir shaked shaul shay
  shmuel tzvi tzipi vered yarden yehuda yehudit zeev zehava zvi agam alma amichai amnon amos anat
  ariella arik arnon asher avital aviad aviram avner bat bracha carmel carmela chava dafna devora
  doron dorit dotan efrat efraim elinor eliad elior elisheva emanuel gad gadi geva golan hagar hagai
  hanan harel hen ilai illai kobi kfir liel lihi limor lotem malka matar mor nahum nava nehama netta
  neta nili nimrod nuriel ofra ophir osnat pnina raanan ravit rivki shachar shalev shani sharon shaya
  shelly shlomi shmulik simcha tali tehila tiferet topaz tuvia tzlil yakir yaron yedidya yishai zamir
  abdul abdullah adnan akram anas anwar ayman aziz bassam fadi fahad fares ghassan habib hadi haitham
  hani hisham imad iman jabir jaber lamia latifa maha majid marwan muna munir nizar qasim rafiq
  reem riad sabah safiya shadi sharif suha suleiman talal taha wael yahya yasser zaki zahra ziyad
  adaeze adanna adwoa ayo ayodele babajide bongani chinua chukwu dayo ebele efua eshe fola gugu ife
  ifeoma jelani kagiso kato kehinde khadija kunle lindiwe makena mandla nala neo nkechi nomsa obi okoro
  olu oluwa palesa rudo sekou simba sizwe tendai uche wangari yaw yetunde zanele zuberi
  aarti abhishek akash akshay amrita aparna arvind ashok avni bhavna chetan divya gaurav gopal harsh
  hari jaya jyoti karan keerthi kunal lalit manish manoj mohan mukesh nikhil nitin pankaj parvati
  prakash prasad radha rajesh rakesh ramesh rani reena rishi ritu sachin sameer sandeep shreya shruti
  siddharth sneha suresh swati tanvi uma varun vidya vinay vishal vivek yash
  aoi asuka atsushi ayaka chiyo daisuke eiji fumiko hideo hikaru hinata honoka ichiro itsuki jiro
  junko kana kaede katsuo kazuo kei kenta koji kumiko mai mamoru mariko masao masato mayumi megumi
  michiko minato mio momo nao naomi natsuki noriko osamu reiko riku rin saburo saki sayuri shigeru
  shinji shiori shizuka shou shun taichi takashi takumi taro tatsuya tetsuo tsubasa umeko yamato yasuo
  yoshi yoshiko yui yumi yuma yuto
  aiguo baozhai bohai changming daiyu huiling jianguo jiahui lihua meiling qiang shan xiaoming xiu
  yifan yulan zhen zihan dong gang guang hua huan kang lian peng qing rong shu wan xia xue ying yong yu
  bora chanwoo dohyun eunwoo haneul haeun hyejin jaehyun jihye jinwoo junho kyung minji minseo nari
  sangwoo seoyeon somin subin sunhee taehyun yeji yejun yoon
  bayu bima cahya dimas eka fajar gita indah intan joko kadek ketut made nyoman rani ratna sari wayan
  wulan yudi diem duc hoa khanh kim lien long ngoc phuong quang thao thu trang trung tuyet
  afonso alberto alfredo alonso amparo anselmo armando arturo aurelio benito bernardo braulio
  candela claudio consuelo cristina cristobal domingo efrain elvira ernesto esteban estela eugenia
  fabiola facundo fermin fidel gael gerardo gilberto gonzalo graciela gregorio guadalupe guillermo
  heitor hernan horacio humberto itzel jaime jacinta jorge josefina lautaro leandro leticia lourdes
  luisa macarena marcela marcos mariano marisol mauricio maximo mercedes nestor octavio osvaldo
  patricio rocio rodolfo rodrigo rogelio romina rosalia santino soledad susana teo tomas ulises
  vicente violeta yolanda zulma
  aldo alessio beppe carlo cosimo dario davide donatella elio emanuele enrico ettore fabio fabrizio
  federico filippo gaetano giacomo giada gino gregorio ilaria ludovica luciano massimo nicola ornella
  pasquale pietro raffaele renato riccardo rocco sandro simona tommaso tullio umberto valerio
  adele agathe alain alix anais armand arnaud aurelie baptiste basile benoit bernard bertrand cedric
  clemence clement corentin cyril delphine didier eloi emile eric fabien fabrice gaspard gauthier
  gilles guillaume helene henri herve jeanne jerome jules julien laurent leon lucien madeleine marc
  marius mathilde maurice melanie nadine nicole noemie odette olivier pascal patrice philippe quentin
  raoul regis rene romain sabine sebastien sylvain sylvie thibault thierry valerie vincent yann yves
  achim albrecht anke anneliese bernd birgit britta detlef dirk eberhard elke emil ernst franz
  friedrich gerhard gisela gottfried gregor gudrun gunther hannelore heike heinz henrik herbert horst
  jens jochen jorg katrin kerstin konrad kurt liesel lutz manfred markus matthias moritz norbert
  rainer reinhard renate rolf rudolf siegfried silke stefanie svenja thorsten tilman tobias torsten
  udo ulrich ursula uwe volker walter werner wilhelm
  aksel alva anette arne asger astri bente birgitte bodil dag eilif einar eirik elin emilia espen
  even filip frode gerd gro gunnar haakon halvor hanne hedda hedvig henning ida inga inger ivar
  jesper johan jorgen kaja kari kasper kirsten kjell kristian lasse liv mads maren marit mette
  mogens morten nora oda ola olav oskar per petter ragnhild rasmus roald rune sigurd silje siri
  solveig sondre stig stine svein tor tora tormod torvald trond trygve ulf unni vidar viggo ylva
  aleksei alina alisa alla alyona anatoly arina arkady artyom danila denis elizaveta evgeny fedor
  fyodor gennady grigory ilya inna ivanka kira klara konstantin lada larisa leonid lev lidia
  lubov lyudmila makar margarita marina matvei maya mila nadezhda nikita nina oksana pasha polina
  roman rostislav semyon slava snezhana stas stepan timur tolya ulyana vadim valentin valeria
  varvara vasily veronika viktoria vitaly vlada vova yana yaroslav yegor yelena yulia zhenya zina zoya
  agnieszka aleksander andrzej bartek beata bogusia dawid dorota ewa filip grzegorz halina iwona
  jadwiga janusz jerzy joanna justyna kacper kamil karolina krzysztof leszek lukasz maciej magda
  malgorzata marcin mateusz michal mikolaj natalia patryk przemek radek rafal slawek stanislaw
  szymon tadeusz tomek urszula wanda weronika wiktor zbigniew
  aleksandar ana bojan bojana branko danijel darko davor dejan dusan filip hrvoje ivana jasna josip
  jovan katarina ljubica lazar mirjana miroslav nenad petra predrag sanja sasa slobodan snezana tihana
  tomislav vlado vuk zdravko zeljko zlatan
  achilleas aggelos alexandros anastasios andreas apostolos aris athanasios christos evangelia
  georgios ioanna ioannis kalliope kyriakos maria markos nikolaos panagiotis petros sofia spiros
  thanos theodoros vasilis xenia yorgos zoi
  ahmet aslan asli ayla baris berk betul cagla ceren defne derya ebru ece emine engin eren erkan
  esra fatih feride gokhan gul hakan halil hande hatice huseyin ibrahim ilker irem kaan kemal koray
  mert murat nazli nur oguz onur orhan osman ozan ozge pinar ramazan seda sibel tarkan tolga tugba
  ugur umut volkan yasin yavuz yigit
  abbas akbar alireza amirali arash ardeshir armin arman azadeh babak behnam behrouz bijan ehsan
  fariba farzaneh forough golnaz hamid homa jamshid kaveh kian kourosh ladan laleh mahsa mandana
  mina mitra nader nazanin nima omid parviz payam pegah ramin sahar saman sepideh shahram siamak
  sina taraneh yalda
  adrienn agnes andras balazs bela csaba dora eszter ferenc gabor gyorgy ildiko imre janos jozsef
  kata katalin klara laszlo marton miklos peter reka sandor szabolcs tamas tibor viktor zoltan zsolt
  alexandru andrei bogdana catalin cosmin cristian dan dragos elena florin gheorghe horia ion ionut
  iulia larisa liviu lucian marius mircea nicolae octavian raluca razvan roxana sorin stefania tudor
  valentin aleksi antti eero eeva eino heikki helmi ilmari jari johanna juha jukka kaisa kalle lauri
  marja markku oili oskari paavo pekka petri pirkko risto saana sanna sini tapio timo tuomas veikko
  aled alasdair ailsa aine aisling brendan brian brigid caitlin callum cathal cian ciara colm cormac
  craig dara deirdre dermot donal eilidh eimear eoin fergus finnian fionn gavin glenda graham gwen
  gwyneth hamish iain idris isla keira kieran lachlan lorcan mairead malcolm maeve mhairi moira
  morag muriel nessa niall nuala oisin oonagh orla padraig roisin ronan rory ruairi shona sinead
  sorcha tadhg una
  adela adelaide agatha albie alfonso alina alistair alma althea alton alva alvin alyssa amos ansel
  antonia april ariana arielle arlo arnold astor atticus august augustus avery barnaby barney barry
  basil beau becket benedict bennett bert bertha bessie betsy blaine blair blake boyd bradley brady
  braden brent brett bridget briana brianna brock brody bryce bryson byron cade caden caitlyn calla
  callie calvin camden cameron camryn candace carl carla carly carolina caroline carrie carson casey
  cassandra cassidy cecil cecilia celeste celia chandler chance chase chelsea cherry chester clarence
  clarissa claude clay clayton cliff clifford clint clinton clyde cody cole colby coleman colin
  constance cooper cora coral cordelia corey corinne cory courtney curtis dale dallas dalton damien
  damon darcy daria darian darius darla darlene darrell darren dawn dawson dean deanna debbie deborah
  delia della demetrius denver derek derrick desmond destiny dexter dominique donovan dora doreen
  dorian doug dwayne dwight earl easton edgar edith edmund edna edwin eileen elaine eleanor eli elliot
  elliott ellis elmer elton elvin emerson emery emmett enid erin ernest ernie errol esmeralda estelle
  ethel eugene eunice evangeline evelyn everett ezekiel faith farrah faye felicity fern finley finnegan
  fletcher flora florence floyd flynn ford forrest frances franklin gail garrett garth gary geoffrey
  georgia georgina gerard gilbert gina ginger giselle glen glenn gloria gordon grady grant greer
  gretchen griffin guinevere gus gwendolyn hadley hal hank harley harper harriet harris harrison harvey
  hattie hayden hazel heath hector heidi henrietta hilary hilda holden homer hope horace howard hugh
  humphrey ian ibby ida imogen india ingrid ira irene iris irving isabelle isadora isla ivory jace
  jackson jade jaden jamie jared jasmine jason jasper jay jayce jayden jed jefferson jenna jeremiah
  jerome jill jillian joan joanna joanne jocelyn jody jolene jon jonas jordyn jose josh josiah joy
  juanita judah judd jude jules juliana juliet june juniper justine kaitlyn kara karl kasey katelyn
  kathy katrina kay keira keith kellan kelsey kelvin kendra kent kerry kiara kiera kingsley kip kirsten
  kitty kristen kristina kristy kyla kyra lacey lana lance landon lara larissa latoya laurel laurie
  layton leann lee leigh leila leland lena leon leona leonard leopold leroy leslie lester lewis lila
  lillian lincoln lindsay lindsey lionel lloyd lola lorelei loretta lorraine lottie lou louisa louise
  lowell lucille lucinda lucius luther lydia lyle lyra mabel mack mackenzie macy maddox maeve magnolia
  malachi malcolm mallory mandy marcia marcy margot marian marianne marie marina marion marissa marjorie
  marla marlene marlon marsha marshall marvin matilda maude maureen maurice mavis maxine maxwell may
  melinda melody melvin mercy meredith merle mervin mildred millicent minerva mindy miranda mitch
  mitchell mitzi moira mona montgomery morgan morris mortimer muriel myles myra myrtle nadine nancy
  nanette naomi nash natalia ned nell nellie nelson neville nigel nikki noel nolan nora norm norma
  norman odell odessa olive ophelia opal oprah orlando orson orville oswald otis otto owen pam pansy
  parker pat patience patsy patti pauline payton pearl peggy penny percy perry petunia peyton phyllis
  pierce polly porter preston priscilla prudence quincy quentin rafe raina ralph ramona randall randolph
  raven raymond reagan reba reed reginald reid remington remy rene rex rhea rhett rhoda rhonda ria
  rita river robbie roberta robin rocky roderick rodney roger roland roman romeo ron ronald ronan ronnie
  rory rosalie rosalind rosanna rosemary ross rowan rowena roxanne roxy rudy rufus rupert russ rusty
  ryder ryker sabrina sage sally salvador sanford sasha sawyer scottie seamus selena selma serena seth
  shane shannon shari shaun shauna shawn sheila shelby sheldon shelley sheri sherman sherri sherry
  sherwin sidney sierra simone sloane sonia sonya spencer stacey stacy stan stanley stella sterling
  stuart sue susanna suzanne suzy sybil sydney sylvester sylvia tabitha tamara tammy tanner tasha tatum
  taylor teagan terence terrance terrence tess tessa thaddeus thea thelma theodora theodore tiffany
  tiana timmy tito tobin todd tommie toni tony tricia trina trinity trisha tristan trixie trudy tucker
  tyrone tyson ulysses ursula valerie vaughn velma vera verity vern vernon vicki vicky viola virgil
  vivian wallace walt wanda warren waylon wendell wesley weston whitney wilbur wilfred willa willard
  willis wilma winifred winnie winona winston woody wren xander yolanda yvette yvonne zane zelda zeke
  zelma zena zion zora
`;
