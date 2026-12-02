-- Atualização aditiva para o memorial 2.2. Não altera migrações anteriores.
-- A origem é estável mesmo quando visitantes já ocuparam os IDs 7, 8 e 9.
-- NULL permanece disponível para quantos relatos de visitantes forem necessários.

ALTER TABLE posts ADD COLUMN source_key TEXT;
CREATE UNIQUE INDEX idx_posts_source_key ON posts(source_key);

-- Identifica os seis originais sem alterar texto, ordem ou decisão da família.
UPDATE posts SET source_key = CASE id
  WHEN 1 THEN 'cleudes'
  WHEN 2 THEN 'anna'
  WHEN 3 THEN 'izabelly'
  WHEN 4 THEN 'albair'
  WHEN 5 THEN 'alan'
  WHEN 6 THEN 'ana-paula'
END
WHERE id IN (1,2,3,4,5,6) AND is_original=1 AND source_key IS NULL;

-- Novas homenagens fornecidas pela família, com textos integrais e títulos editoriais.
-- IDs são atribuídos pelo banco. Em conflito de origem, preserva o registro existente.
-- BEGIN FAMILY STORY INSERTS

INSERT INTO posts (source_key,author,relationship,title,body,email,video_url,status,display_order,is_original,published_at)
VALUES ('anacarla','Anacarla','Irmã','A vida em cada passo','Bom, pra mim é muito fácil e ao mesmo tempo é muito difícil falar do irmão. É difícil principalmente por saber que hoje ele não tá mais comigo. Porém é muito fácil lembrar de tudo que ele me passou, de tudo que ele me ensinou. Porque eu acho que quando a gente complica muito a vida, quando a gente complica muito as coisas, fica difícil da gente lembrar. É como você tentar lembrar de detalhes de um quebra-cabeça muito grande com muitas peças. É difícil de lembrar. O nosso cérebro não guarda tudo. Nós não somos capazes de se atentar a cada detalhe. A gente só pega coisas importantes daquilo e guarda na memória. Agora, quando se trata do meu irmão e de toda a história que nós vivemos nessa terra, é muito fácil porque sempre foi tudo muito simples. Nunca foi complicado. Sempre foi muito simples, como um céu e uma nuvem, que é nítida aquela nuvem, você consegue se lembrar dela e você consegue lembrar de todos os detalhes porque ela é simples. E acho que o maior ensinamento que eu tive com o meu irmão é exatamente esse, é ser simples. Que não é errado nós sermos ambiciosos, não é errado nós queremos conquistar as coisas e trabalhar e correr atrás das coisas. E essa vida frenética que a gente leva. Mas que acima disso tudo sempre esteja a nossa simplicidade. Que o que importa é a gente estar vivendo o momento presente. O que importa é a gente estar aproveitando isso também durante o caminho, durante essa corrida que é a vida, mas aproveitar cada passo. Porque se uma hora isso tudo acaba, porque quando acaba é de repente, né? Como foi a partida dele, foi de repente, foi num dia comum, um dia qualquer, onde todo mundo tava vivendo numa correria. E foi onde ele partiu. E graças a Deus ele soube aproveitar tudo isso no caminho. Ele soube aproveitar a vida dele, cada passo que ele deu, cada nuvem no céu, cada céu estrelado, em todos os momentos ele sempre me apontava isso, sabe? Ele sempre viveu muito intensamente todos os momentos. Ele, você sentia a presença nele. Se ele tava com você tomando um café, ele realmente estava ali com você tomando um café naquele presente momento, vivendo aquele momento. Se era pra trabalhar, se era pra conversar, se era pra brincar, se era pra jogar a conversa fora. Ele sempre estava vivendo esse presente momento. E eu acho que ele fez mais certo do que muita gente. Meu irmão não era uma pessoa de acumular riquezas, não era uma pessoa de acumular patrimônios, mas com certeza ele acumulou vida. Vida em abundância, porque ele viveu cada momento da vida dele. Ele viveu cada passo do caminho dele. E isso fez com que a história dele estivesse completa. Ele partiu e deixou muitos planos inacabados, deixou muitas histórias inacabadas. Talvez pros outros, mas pra ele não. Essa presença de vida que ele tinha, com certeza fez com que a história dele estivesse sim completa nessa terra. E eu acho que o maior ensinamento que eu tiro disso tudo é exatamente esse. Com certeza a partida dele me transformou. Eu posso dizer que parece clichê, mas me transformou. Eu vejo a vida hoje com outros olhos. Eu vejo a vida hoje com os olhos que ele enxergava de ser mais simples, de você não precisar de muito pra ser feliz. Você tem que sim correr atrás do muito, você tem que correr atrás das suas coisas. Só que nessa corrida você também pode ser feliz nesse caminho. Então é você feliz com aquilo que você tem enquanto você conquista aquilo que você busca. E o meu irmão, ele era o meu alicerce, assim, ele era realmente uma aliança que eu tinha porque se eu precisava de um conselho, eu falava com o meu irmão. Se eu precisava de um direcionamento, eu pedia opinião pro meu irmão. Até hoje, se eu preciso, eu imagino o que meu irmão falaria, qual seria a reação dele. O meu irmão, eu lembro quando eu comprei o meu carro e pras pessoas que eu apresentei. Claro que amigos ficaram felizes e é uma conquista, né? Eu sempre quis, eu sempre almejei isso. Mas eu tenho na minha memória que ele foi a única pessoa que deu um sorriso largo, de orelha a orelha, no momento em que me viu com aquele carro. Que me deu parabéns e que me abraçou forte e que comemorou. Ele era o tipo de pessoa que ele comemorava comigo cada pequena vitória, sabe? Desde uma meta que eu alcançava, desde algo que eu queria fazer, por mais simples, por uma tarefa simples que fosse, ele ficava muito feliz. E era uma felicidade genuína. Você sentia desde o coração dele a felicidade porque ele realmente é o tipo de pessoa que se alegra, ele se alegrava por mim. E isso eu sinto muita falta, muita falta, mas eu sei que ele tá se alegrando por mim hoje de onde ele estiver também. E eu não deixo de compartilhar com ele as minhas conquistas e não deixo de sentir a presença dele nas minhas conquistas porque aquele sorriso que ele me dava e aquela felicidade com que ele me acolhia e me abraçava, eu ainda sinto até hoje. E eu vou sentir pra sempre. E ele sempre foi, a gente se aproximou muito. Nós sempre fomos muito próximos, muito ligados. Nós tínhamos uma ligação de alma realmente. Mas eu me afastei por um tempo, a gente acabou se afastando e depois a gente se reencontrou e ainda tornou mais forte esse laço. E eu sentia que a gente compartilhava de vários pensamentos em comum. E quando não era em comum a gente conseguia debater, a gente conseguia conversar. Então assim, eu acho que o meu irmão é o tipo de pessoa que a gente precisa carregar no coração. Não tem como a gente viver uma vida sem olhar a vida com os olhos que ele olhava. E é isso que eu procuro fazer todos os dias. E eu sinto muita falta dele, presença fisicamente, mas eu sei que ele tá comigo e eu levo tudo isso comigo no meu coração e eu vou levar pra sempre até que a gente se reencontre de novo','','','approved',36,1,strftime('%Y-%m-%dT%H:%M:%fZ','now'))
ON CONFLICT(source_key) DO NOTHING;

INSERT INTO posts (source_key,author,relationship,title,body,email,video_url,status,display_order,is_original,published_at)
VALUES ('catia','Cátia Juliana Piovesan Calegaro','Irmã mais velha','Parceiro desde a infância','CRISTIAN DOUGLAS PIOVESAN

Meu nome é Cátia, sou irmã maus velha do Cristian e como irmã mais velha não poderia deixar de falar da nossa infância, pois, por alguns anos era só eu e ele, eu tinha aprox. 10 anos quando comecei cuidar dele, arrumava o cabelo dele pra ir pra escola, passava gel e fazia um topetinho, pegávamos dois ônibus pra ir pra escola que ficava no centro da cidade, ele era muito engraçadinho, no ônibus, ou ele dormia ou ele ficava brincando de lutinha com seus adversários imaginários, parecia um doidinho kkkk, sempre muito quieto e caseiro, era ele e o mundo game dele, desde que ganhou seu primeiro vídeo game por volta dos 5 ou 6 anos, ele descobriu que esse era o mundo dele, e foi pra vida toda.

Eu só gostava de ficar na rua brincando e ele sempre em casa com seu vídeo game, eu admirava a inteligência, ele sempre sabia de tudo, e era parceiro em tudo, eu aprontava e ele nunca contava pra ninguém, sempre foi meu cúmplice kkkk

Ele tinha uma paz, uma calma, uma paciência que era só dele, mas quando ficava bravo com algo também, ixxxiii, tinha que sair correndo.

Na adolescência virávamos a noite jogando Tony Hawk, jogo de skate, ele não saia da frente da TV enquanto não zerasse o jogo novo, depois ia e comprava outro, e assim ele seguia em busca de zerar todos os jogos possíveis, e ele conseguia pois ele era o melhor.

Depois nos afastamos um pouco porque eu saí de casa e deixei toda a responsabilidade da casa e das crianças com ele, eu sempre fui muito avoada e ele sempre pé no chão, mesmo assim nunca reclamou, sempre deu conta de tudo, fazer faculdade e ainda cuidar de 3 crianças, pois a mãe sempre precisou trabalhar muito pra poder sustentar todos, já que crescemos sem pai.

Ele nunca disse, mas eu sei que ele começou a gostar de Rock por minha causa porque eu gostava quando era adolescente e também torcia pro mesmo time que eu PALMEIRAS.

Depois na fase adulta ele virou ateu, embora cresçamos na igreja, eu ficava pensativa e triste com isso pois sempre fui cristã, mas 1 mês ante de morrer ele deu graças a Deus pela sua vida e por tudo, isso conforta demais o meu coração.

Sou grata demais a Deus pela passagem desse ser iluminado nesse mundo.

Hoje, e até o fim dos meus dias sigo na esperança de reencontrar ele com Jesus na eternidade.

Cátia Juliana Piovesan Calegaro

25/11/2026

','','','approved',35,1,strftime('%Y-%m-%dT%H:%M:%fZ','now'))
ON CONFLICT(source_key) DO NOTHING;

INSERT INTO posts (source_key,author,relationship,title,body,email,video_url,status,display_order,is_original,published_at)
VALUES ('denice','Denice','','A leveza de viver','Cristian Douglas Piovesan falar e descrever vc é muito fácil vc sempre foi muito verdadeiro muito transparente em suas decisões atitudes sempre levou a vida muito simples  de boinha como gosta de dizer nesses 20 anos que convivíamos juntos que Deus me permitiu conviver com vc eu aprendi tanto e que bom que aproveitamos cada momento e não tem como esquecer da nossa volta da viagem que fizemos para SC vc veio dirigindo com pouca experiência mas com muita atenção cuidado e cautela sempre atento nas coordenadas da sua mãe e brincamos muito nossas risadas quando eu queria convencer a todos que a cor de sovaco deveria ser aceito na brincadeira de stop e vc acabou aceitando devido audácia minha de criar essa cor kk  e a leveza que levou a vida nos deixa ensinamento de que sempre temos que agradecer a tudo  que temos e vivemos  e guardar esse seu exemplo de simplicidade de ser feliz é isso que importa o bem mais valioso que vc conquistou e o maior tesouro que uma pessoa pode ter que amor a família e aos amigos como vc mesmo verbalizou várias vezes vc estava vivendo seu melhor momento trabalhando em um lugar que te trazia paz feliz com possibilidades de conhecer pessoas de vários pais falar vários idiomas que vc aprendeu sozinho vivendo com o amor da sua vida sempre que chegava para nossos encontros em família sempre com um sorriso no rosto e sempre respondendo o nosso como tá Cris ? e sempre dizia está tudo muito bem e sempre elogiava as nossas comidas humm tá muito bom mãe kkk suas atitudes deu a vc um ritmo de vida que é um privilégio que hj está muito bem ao lado do nosso senhor criado falando da sua existência na terra vc fez história descanse em paz jamais vamos te esquecer amo muito vc ❤️','','','approved',80,1,strftime('%Y-%m-%dT%H:%M:%fZ','now'))
ON CONFLICT(source_key) DO NOTHING;

