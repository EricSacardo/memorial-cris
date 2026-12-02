# Verificação da versão 2.2.0

Data: 01/12/2026.

## Resultado

- Compilação de produção do Next.js concluída, com exportação das páginas pública e administrativa para `out/`.
- Verificação de TypeScript concluída sem erros.
- **41 testes aprovados:** 19 do backend, 4 de migração de dados e 18 do atualizador. O comando `npm test` executa as três suítes e a verificação de tipos.
- Os nove textos foram comparados integralmente com os TXT recebidos ou com a extração do Word. Os três anexos novos foram copiados byte a byte. A extração da Cátia preserva título, 13 parágrafos, assinatura, data e o parágrafo final vazio; as duas páginas do Word foram inspecionadas após renderização.
- As 14 citações são trechos literais dos nove autores, entre 59 e 152 caracteres. Todas as pessoas aparecem, com no máximo dois trechos por autora ou autor e sem repetições consecutivas de autoria.
- Revisão no navegador confirmou nove cartões, os créditos do carrossel, a pausa no primeiro clique, a navegação entre autorias e a abertura dos relatos integrais de Cátia, Anacarla e Denice.
- Revisão em computador e em frames de 390 e 320 pixels. O nome completo da Cátia, o indicador de posição e os controles cabem nas larguras verificadas, sem rolagem horizontal ou transbordamento do rodapé do cartão.

## Preservação de uma instalação existente

A migração `0003_more_family_stories.sql` foi testada em um SQLite da versão 2.1 com IDs 7 a 10 já ocupados por envios anteriores. Os novos relatos receberam IDs automáticos. Os registros anteriores mantiveram seus textos, títulos, ordem, status e datas; mídia, playlist, credenciais, sessões e limites existentes também foram preservados.

As origens estáveis (`source_key`) vinculam cada citação à homenagem correta mesmo quando o ID varia entre instalações. O frontend considera somente relatos retornados pela lista pública e cujo texto ainda contém o trecho. Uma homenagem retirada ou um trecho alterado deixam de alimentar o carrossel na atualização da página; autoria e relação são lidas do registro atual.

Os testes confirmaram que reiniciar ou reaplicar os INSERTs não duplica os relatos, não desfaz edições e não republica textos retirados. As migrações 0001 e 0002 permaneceram byte a byte iguais às entregas anteriores.

O atualizador foi testado a partir das versões 2.0, 2.1 e 2.2. Também foi aplicado a uma extração temporária do ZIP real 2.1 entregue anteriormente. Ele preservou o banco durante a cópia, o arquivo de acesso, as configurações Cloudflare e um original com anotação local. Copiou os quatro arquivos novos de origem, manteve a validação das dependências e foi idempotente. Backup e restauração após falha de cópia também foram verificados.

## Funcionalidades mantidas

As fotografias, os mapas estelares e a playlist TUT foram preservados. A versão 2.1 já havia verificado o mapa do nascimento às 11h00 e o player em computador e celular. Na sessão sem login usada naquela revisão, o Spotify exibiu a modalidade Preview; a reprodução integral para todos os visitantes não é prometida.

Menu móvel, galeria ampliada e formulário público mantêm o comportamento anterior. Os testes do backend cobrem pendência, aprovação, retirada, edição, publicação própria, proteção dos originais, autenticação, origem dos formulários, limites, Turnstile, exportação, persistência e mídia opcional. Os três novos originais podem ser editados e retirados pelo administrador, com a mesma proteção contra exclusão acidental dos anteriores.

## Limites desta verificação

O iniciador e o atualizador `.bat` foram revisados, mas não executados nativamente no Windows. O helper e seu fluxo interativo foram executados em Linux, inclusive com caminhos contendo espaços, acentos, aspas e `&`.

O login e as ações administrativas foram exercitados pelos testes da API. Nenhuma conta Cloudflare, chave de Turnstile ou alteração no Registro.br foi configurada nesta entrega. Para atualizar um site já publicado, aplique `npm run db:prod` antes de `npm run deploy`; a nova API utiliza a coluna criada pela migração 0003.

## Conteúdo do pacote

Inclui código-fonte, dependências fixadas no `package-lock.json`, site compilado, fotos, nove relatos, anexos originais, migrações, mapas estelares, gerador dos mapas, licenças e instruções.

Não inclui credenciais, banco local de testes, dependências instaladas, arquivos temporários de revisão ou capturas do navegador. Uma instalação nova importa os nove relatos. Uma atualização mantém o banco existente e acrescenta os três relatos no próximo início local.
