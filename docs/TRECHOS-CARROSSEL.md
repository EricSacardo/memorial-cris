# Trechos do carrossel central

## Seleção da versão 2.2

O carrossel reúne **14 trechos dos nove autores** que enviaram homenagens: Cleudes, Anna, Cátia, Anacarla, Izabelly, Albair, Alan, Ana Paula e Denice. Cada pessoa aparece pelo menos uma vez. A sequência intercala as autorias, sem duas citações consecutivas da mesma pessoa; nenhum autor ocupa mais de dois dos 14 trechos.

As citações são lembranças escritas pelos autores sobre o Cris. Não foram atribuídas a ele como se fossem falas suas. A seleção preserva grafia, maiúsculas e minúsculas, acentos, espaços internos, pontuação e expressões de cada texto. Alguns originais são parágrafos longos; nesses casos, o recorte é uma passagem contínua do original, sem palavras acrescentadas.

## Origem e vínculos

Os dados ficam em `src/data/featured-quotes.ts`. Cada objeto contém `id`, `text`, `author`, `relationship` e **`sourceKey`**. Essa chave corresponde ao campo **`source_key`** da homenagem. Ela substitui o vínculo anterior por ID numérico, para que registros já existentes em uma instalação não sejam confundidos com os novos relatos.

Os IDs 7, 8 e 9 de `initial-stories.json` são referências de uma base nova; não devem ser forçados sobre os IDs de uma instalação existente. As chaves estáveis são as mesmas em qualquer base.

| Chave | Autor | Relação informada | Trechos | Texto de origem |
| --- | --- | --- | ---: | --- |
| `cleudes` | Cleudes | Mãe | 1 | `relato Cleudes (mae).txt` |
| `anna` | Anna | Esposa | 2 | `Relato Anna (esposa).txt` |
| `catia` | Cátia Juliana Piovesan Calegaro | Irmã mais velha | 2 | `relato catia(irmã mais velha).extraido.txt` |
| `anacarla` | Anacarla | Irmã | 2 | `Relato Anacarla.txt` |
| `izabelly` | Izabelly Piovesan | Irmã / sobrinha | 2 | `relato Izabelly Piovesan.txt` |
| `albair` | Albair | Tio | 1 | `Relato Albair (tio).txt` |
| `alan` | Alan Leonardo Piovesan | Irmão | 2 | `Relato Allan (irmao).txt` |
| `ana-paula` | Ana Paula | Prima | 1 | `RElato Ana Paula.txt` |
| `denice` | Denice | Não informada | 1 | `Relato Denice.txt` |

O texto de Cátia foi extraído do DOCX original com `python-docx`, preservando seus 13 parágrafos, inclusive o título, a assinatura, a data e o parágrafo final vazio. O arquivo não contém tabelas. O DOCX e a extração textual permanecem em `relatos-originais`. O corpo foi produzido pela união dos textos dos parágrafos com uma linha em branco entre eles, sem correções de escrita.

A relação de Anacarla como irmã é explícita no relato. Cátia se identifica como irmã mais velha e assina seu nome completo. O relato de Denice não especifica parentesco; por isso o campo `relationship` fica vazio.

O arquivo `texto central.txt` não tem autoria identificada. Suas frases não foram atribuídas a nenhum dos nove autores nem usadas para completar a seleção.

## Sequência das citações

### 1. Cleudes

> eu só tenho gratidão por ter sido sua mãe e vc meu filho , o qual temos um laço muito forte e vai continuar ...

Chave `cleudes` · `cleudes-laco` · 111 caracteres.

### 2. Anna

> Viver com o Cris foi um dos meus maiores presentes da vida.

Chave `anna` · `anna-presente` · 59 caracteres.

### 3. Cátia Juliana Piovesan Calegaro

> eu admirava a inteligência, ele sempre sabia de tudo, e era parceiro em tudo, eu aprontava e ele nunca contava pra ninguém, sempre foi meu cúmplice kkkk

Chave `catia` · `catia-cumplice` · 152 caracteres.

### 4. Anacarla

> Meu irmão não era uma pessoa de acumular riquezas, não era uma pessoa de acumular patrimônios, mas com certeza ele acumulou vida.

Chave `anacarla` · `anacarla-vida` · 129 caracteres.

### 5. Izabelly Piovesan

> E, mesmo assim, com toda a abundância de inteligência, ele escolheu ser feliz.

Chave `izabelly` · `izabelly-feliz` · 78 caracteres.

### 6. Albair

> seu sorriso gostoso e largo,  ele sempre sereno passava muita luz , sabedoria e era simplesmente maravilhoso encontra_lo...

Chave `albair` · `albair-serenidade` · 123 caracteres.

### 7. Alan Leonardo Piovesan

> A graça nunca esteve apenas na recompensa, mas em compartilhar aquele momento.

Chave `alan` · `alan-compartilhar` · 78 caracteres.

### 8. Ana Paula

> O Cris via tudo com um olhar só dele. Não apenas via, mas observava e compreendia.

Chave `ana-paula` · `ana-paula-olhar` · 82 caracteres.

### 9. Denice

> e a leveza que levou a vida nos deixa ensinamento de que sempre temos que agradecer a tudo  que temos e vivemos

Chave `denice` · `denice-leveza` · 111 caracteres.

### 10. Anna

> Desse primeiro dia em diante, nunca mais nos soltamos … nem agora.

Chave `anna` · `anna-juntos` · 66 caracteres.

### 11. Cátia Juliana Piovesan Calegaro

> Ele tinha uma paz, uma calma, uma paciência que era só dele, mas quando ficava bravo com algo também, ixxxiii, tinha que sair correndo.

Chave `catia` · `catia-paz` · 135 caracteres.

### 12. Anacarla

> Ele era o tipo de pessoa que ele comemorava comigo cada pequena vitória, sabe?

Chave `anacarla` · `anacarla-vitorias` · 78 caracteres.

### 13. Alan Leonardo Piovesan

> Algumas pessoas deixam fotografias, outras deixam objetos. O Cris deixou um mundo inteiro para eu revisitar.

Chave `alan` · `alan-mundo-inteiro` · 108 caracteres.

### 14. Izabelly Piovesan

> Então, muito obrigada, Cris, por tudo. Por tudo o que você foi pra gente e por tudo o que você sempre vai ser pra gente.

Chave `izabelly` · `izabelly-gratidao` · 120 caracteres.

## Verificação literal

As 14 citações foram verificadas como substrings exatas tanto do corpo em `initial-stories.json` quanto de seu TXT original ou da extração do DOCX. Os nove corpos do JSON também foram comparados integralmente com esses arquivos de texto. As verificações passaram. Os trechos têm entre **59 e 152 caracteres**, para permitir leitura confortável no carrossel em celular.

Nenhum texto recebeu correção ortográfica, capitalização automática, reticências acrescentadas ou pontuação inventada. Os três anexos novos foram copiados byte a byte para a pasta de originais. O DOCX permanece intacto; somente sua extração textual é usada para publicar o relato.

Na interface, a homenagem de origem deve estar aprovada e o corpo atual deve continuar contendo o trecho literal. Se ela for retirada ou o trecho for removido em uma edição, a citação deixa de ser exibida. A autoria e a relação mostradas devem acompanhar os dados atuais da homenagem.

## Integridade dos textos usados

| Chave | SHA-256 do TXT usado na verificação |
| --- | --- |
| `cleudes` | `bac579d1f18919e147790188ee16e440076d508f6c406c75d06fbfabc612d382` |
| `anna` | `1068ebfe1b0e42f6a172bd2ddaf8bb7ce4dea6693c46b2a7f5d66d61fcd06366` |
| `izabelly` | `dee00d32b3a70431ba76ed9e430c708cb74938e3f698bb9ed6f62a7511292702` |
| `albair` | `74123fa90dd83c5b12d165702506de031bcda5033e0f3ae082cbf87e85d0f7e8` |
| `alan` | `0db7ccf6c363bf51882b05f7f02a936ff99a93c306438c4f60a95e27f1c06138` |
| `ana-paula` | `6afe8db7783c027c471565bb9dd05e0abf82604e5ef267cba91ef625997364f0` |
| `anacarla` | `e2aa26159549c4eb713a661ae9901255984f4002a27197971a8797097ff72227` |
| `catia` | `14935170ffd8de498d5efceeed30debbf19ffce1faa623641a69f8eb2f8fdb6f` |
| `denice` | `357fbf25d5e5d59717fcf325b294b64be1eca6d37f4999ae8f740d8a1bfbb1e7` |

O arquivo Word original de Cátia foi preservado com SHA-256:
`364658fa6aa517336231df5aed6d6cf9d9319184930cd077a14173cef3fcdcc4`
