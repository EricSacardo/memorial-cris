# Conteúdo do memorial

## Fontes e integridade

As 12 fotografias foram recuperadas do pacote `memorial-cris-site-completo(1).zip` fornecido pelo usuário. Os JPEGs em `public/images` são cópias idênticas aos arquivos do pacote; não receberam retoques, substituição de rostos, filtros nem recortes permanentes. Os seis relatos iniciais foram comparados com os anexos individuais atuais e coincidem byte a byte.

Na versão 2.2 foram recebidas mais três homenagens: os TXT de Anacarla e Denice e o DOCX de Cátia. Os três arquivos foram copiados integralmente para `relatos-originais`. Os dois TXT são usados sem alterações. O Word foi lido com `python-docx`: seus 13 parágrafos, incluindo título, assinatura, data e parágrafo final vazio, foram preservados na extração `relato catia(irmã mais velha).extraido.txt`, com uma linha em branco entre parágrafos. Não há tabelas no documento. Nenhum relato recebeu correções de grafia ou pontuação.

O arquivo `src/data/photos.json` descreve somente o que é visível nas imagens. Datas, locais e nomes de outras pessoas não foram inferidos das fotografias. As posições sugeridas são orientações de enquadramento CSS; abrir uma fotografia deve permitir ver o quadro inteiro.

`src/data/memorial.ts` contém texto editorial baseado nas informações expressas por Eric nesta conversa: datas, cidades, horários de nascimento e passagem, interesses, idiomas, escolhas profissionais e músicas. A frase de abertura é uma sugestão editorial anteriormente apresentada e aceita no projeto; não é uma fala atribuída ao Cris.

## Fotografias

| Arquivo | Conteúdo visível | Uso sugerido |
| --- | --- | --- |
| `2.jpeg` | Retrato com camisa azul em área externa à noite | Retrato principal, por nitidez e enquadramento |
| `4.jpeg` | Cris segurando a mão de quem fotografa em uma escadaria | Destaque afetivo da galeria |
| `3.jpeg` | Cris junto a uma bateria eletrônica | Galeria / música |
| `8.jpeg` | Sorriso e gesto com a mão em área externa | Galeria / biografia |
| `familia.jpeg` | Fotografia em grupo | Encerramento da galeria |

Os demais arquivos (`1`, `5`, `6`, `7`, `9`, `10`, `11`) também integram a galeria. O pacote anterior continha as fotografias `5` e `6`, que não apareciam na lista de dez anexos individuais mais recente; ambas foram preservadas.

## Homenagens originais

| Ordem | Autor apresentado | Relação | Arquivo original |
| --- | --- | --- | --- |
| 10 | Cleudes | Mãe | `relato Cleudes (mae).txt` |
| 20 | Anna | Esposa | `Relato Anna (esposa).txt` |
| 30 | Eric — reservado, sem publicação | Irmão | Ainda não fornecido |
| 35 | Cátia Juliana Piovesan Calegaro | Irmã mais velha | `relato catia(irmã mais velha).docx` |
| 36 | Anacarla | Irmã | `Relato Anacarla.txt` |
| 40 | Izabelly Piovesan | Irmã / sobrinha | `relato Izabelly Piovesan.txt` |
| 50 | Albair | Tio | `Relato Albair (tio).txt` |
| 60 | Alan Leonardo Piovesan | Irmão | `Relato Allan (irmao).txt` |
| 70 | Ana Paula | Prima | `RElato Ana Paula.txt` |
| 80 | Denice | Não informada | `Relato Denice.txt` |

A posição 30 não é um registro fictício. Ela fica livre para a homenagem que Eric decidir escrever. A identificação de Alan usa a assinatura do próprio relato, `Alan Leonardo Piovesan`, enquanto o corpo preserva o cabeçalho original `Allan`.

Anacarla se refere explicitamente ao Cris como irmão. Cátia se identifica como irmã mais velha e assina `Cátia Juliana Piovesan Calegaro`; essa é a autoria usada na publicação. Denice não informa parentesco no relato, portanto o campo de relação permanece vazio.

Os corpos dos nove relatos em `src/data/initial-stories.json` preservam integralmente o conteúdo dos TXT e da extração do Word, inclusive pontuação, grafia e quebras de linha. Os títulos das homenagens são resumos editoriais para navegação, sem aspas e sem atribuí-los como falas aos autores. Os três títulos novos são **A vida em cada passo** (Anacarla), **Parceiro desde a infância** (Cátia) e **A leveza de viver** (Denice). Os arquivos originais ficam em `relatos-originais` e não são servidos como assets públicos.

`migrations/0002_seed.sql` usa `INSERT OR IGNORE`, atribui `is_original = 1` e não sobrescreve edições, recusas ou decisões de moderação ao ser reaplicada. A data de publicação inicial é a de importação no banco, não uma data suposta de escrita da homenagem.

Os seis registros anteriores no JSON ficaram intactos, com a única inclusão do campo `source_key`. As nove chaves são `cleudes`, `anna`, `izabelly`, `albair`, `alan`, `ana-paula`, `anacarla`, `catia` e `denice`. Os IDs 7, 8 e 9 dos novos registros são referências para uma base nova; uma atualização deve importar os relatos pela chave estável, sem forçar esses números sobre envios que já existam na instalação.

## Carrossel central — versão 2.2

O carrossel reúne **14 trechos literais dos nove autores**, com pelo menos uma citação de cada pessoa. A sequência intercala Cleudes, Anna, Cátia, Anacarla, Izabelly, Albair, Alan, Ana Paula e Denice, sem citações consecutivas de uma mesma pessoa e com no máximo dois trechos por autor. A seleção foi verificada como substring exata de cada arquivo textual de origem e do corpo correspondente. Não foram criadas falas nem atribuídos esses trechos ao Cris.

Os dados ficam em `src/data/featured-quotes.ts`, vinculados à homenagem por `sourceKey`, correspondente ao `source_key` do registro. O vínculo não depende de um ID numérico que possa variar entre instalações. A seleção completa, as autorias e a verificação estão em [TRECHOS-CARROSSEL.md](TRECHOS-CARROSSEL.md).

## Informações confirmadas e pendências

- O relato de Eric permanece em aberto.
- A playlist **TUT**, fornecida para o projeto, é o padrão atual do memorial: **https://open.spotify.com/playlist/7vcavs6zf0eYz9CjHrnKei**. Uma seleção já salva no painel é preservada durante a atualização; o administrador pode substituí-la pela TUT quando desejar.
- **Nothing Else Matters**, do Metallica, permanece como referência à música da cerimônia de despedida, conforme informado pela família.
- O horário de nascimento foi confirmado como **11h00 da manhã**, em Cascavel, em 18/12/1988. O mapa da abertura foi recalculado para esse instante, equivalente a **13h00 UTC**, pois havia horário de verão local (**UTC−02**).
- As 17h45 da passagem são o horário local de Foz do Iguaçu em 19/01/2026. O desenho das estrelas representa posições calculadas; não afirma que as estrelas eram visíveis à luz do dia.

Ambos os horários são diurnos. Os mapas mostram as posições calculadas das estrelas, sem representar sua visibilidade à luz do Sol. Os parâmetros e as fontes estão em [MAPAS-ESTELARES.md](MAPAS-ESTELARES.md).

Não foram reutilizados nomes de familiares ou detalhes biográficos que apareciam no HTML anterior sem confirmação nos relatos ou nas mensagens atuais.
