# Para Sempre, Cris

Memorial de **Cristian Douglas Piovesan** — 18/12/1988 · 19/01/2026  
Endereço definitivo previsto: **https://cristiandopi.com.br**

O projeto reúne os dois mapas estelares, a história do Cris, 12 fotografias originais, nove homenagens da família, música e um painel para receber e moderar novas lembranças.

## Já instalou o memorial? Atualize para a versão 2.2

1. Na janela em que o memorial está rodando, pressione **Ctrl+C** para encerrar o servidor.
2. **Extraia o ZIP novo inteiro em uma pasta separada, fora da pasta antiga.** Não extraia por cima da instalação existente.
3. Na **pasta nova**, abra **`ATUALIZAR.bat`** e informe o caminho completo da **pasta antiga que você já usa**, contendo `INICIAR.bat` e `package.json`.
4. Aguarde a mensagem **Atualização concluída**. Depois, volte à **pasta antiga, agora atualizada**, e abra **`INICIAR.bat`**.
5. Abra **http://localhost:3000**. Se a aparência anterior permanecer no navegador, pressione **Ctrl+F5**.

O atualizador aceita instalações **2.0.0, 2.1.0 e 2.2.0** e preserva **`.dev.vars`**, **`.local`** e **`wrangler.jsonc`**: sua chave de acesso, os relatos, as aprovações, a música salva e a configuração da Cloudflare continuam na instalação existente. Ele também preserva as dependências instaladas e guarda uma cópia dos arquivos substituídos. **Não execute `npm run setup` novamente para atualizar.** O procedimento completo está em **[docs/ATUALIZACAO.md](docs/ATUALIZACAO.md)**.

A versão 2.2 acrescenta as homenagens de **Cátia, Anacarla e Denice**, completando nove relatos originais, e traz um carrossel com **14 trechos das nove pessoas**. Os três relatos são adicionados ao banco local no próximo início, preservando envios, edições e aprovações anteriores. O mapa do nascimento às **11h00** e a playlist **TUT** continuam no projeto. Se outra música já estiver salva no painel, essa escolha é preservada; veja a seção Música abaixo.

Os novos arquivos TXT/DOCX também são copiados para `relatos-originais`. Se algum original de mesmo nome tiver sido alterado na instalação, ele é preservado e o atualizador exibe um aviso; a versão recém-recebida continua disponível na pasta nova extraída.

## Primeira instalação no Windows

1. **Extraia o ZIP inteiro em uma pasta nova**, por exemplo `Imagens\Cris\memorial-cris-pronto`. Abra a pasta extraída, fora da janela do ZIP.
2. Encerre o servidor anterior que estiver usando a porta 3000. No terminal antigo, pressione `Ctrl+C`.
3. Dê dois cliques em **`INICIAR.bat`**. Ele verifica o Node.js e instala as dependências quando necessário. Na primeira execução, gera uma **chave de acesso começando por `cris_`**. Guarde-a no seu gerenciador de senhas antes de pressionar uma tecla para continuar.
4. Aguarde o servidor iniciar e abra **http://localhost:3000**. A primeira preparação pode levar alguns minutos. Mantenha a janela do terminal aberta enquanto estiver usando o site.
5. O painel fica em **http://localhost:3000/admin**.

É necessário **Node.js 22.13 ou mais recente**. Se faltar, instale a versão LTS pelo [site oficial do Node.js](https://nodejs.org/) e abra o iniciador novamente. A primeira instalação precisa de internet. O player do Spotify também precisa de conexão.

O `INICIAR.bat` trabalha somente na pasta em que foi extraído. Não modifica o projeto anterior nem configura o domínio. Em um terminal, o mesmo fluxo de primeira instalação é:

```powershell
npm ci
npm run setup
npm run dev
```

`npm run setup` gera uma chave aleatória e a mostra **somente nessa execução**; apenas o hash da chave é salvo. Guarde a chave antes de iniciar o servidor e cole-a no campo de acesso do painel. Não há senha padrão no pacote. Se perder a chave, rode `npm run setup` novamente e reinicie o servidor: a nova configuração substitui a chave anterior e encerra as sessões antigas.

Quem preferir iniciar por PowerShell pode executar `scripts\start-windows.ps1`, se a política local permitir scripts. Ele chama o mesmo iniciador e não altera a política de execução do Windows. O arquivo `.bat` é a opção direta.

### Se a porta estiver ocupada

Encerre a janela do Next.js antigo antes de iniciar este projeto. Este memorial usa a porta **3000** para o site e a API e a **3001** para o Next.js durante o desenvolvimento. Para manter as funções de envio e administração, acesse a porta 3000.

## Como usar o painel

As novas homenagens dos visitantes entram em **Pendentes**. Você pode ler, aprovar ou recusar antes de qualquer publicação. O painel também permite escrever uma homenagem própria, editar os textos, ajustar a ordem, mudar a música e exportar os relatos.

Os nove relatos recebidos estão preservados nos arquivos originais. A ordem inicial é Cleudes, Anna, Cátia Juliana Piovesan Calegaro, Anacarla, Izabelly, Albair, Alan Leonardo Piovesan, Ana Paula e Denice. A terceira posição continua disponível para o relato de Eric, quando ele desejar escrevê-lo. Não há homenagem inventada em seu nome. Em instalações existentes, as ordens que você já ajustou são mantidas.

O carrossel central apresenta trechos literais de diferentes familiares, com a autoria de cada lembrança identificada. A seleção e a verificação das citações estão em [docs/TRECHOS-CARROSSEL.md](docs/TRECHOS-CARROSSEL.md).

As 12 fotos iniciais fazem parte do projeto. O envio público desta primeira versão recebe **textos**. Se o armazenamento de mídia for configurado no futuro, o formulário passa a oferecer também uma fotografia em JPG, PNG ou WebP, como explicado no guia técnico.

## Música

O player usa a playlist **[TUT](https://open.spotify.com/playlist/7vcavs6zf0eYz9CjHrnKei)** como padrão quando nenhuma escolha foi salva no painel. Endereço para copiar: **https://open.spotify.com/playlist/7vcavs6zf0eYz9CjHrnKei**.

Se você já tinha salvo outra música ou playlist, a atualização preserva essa escolha. Para usar a TUT, entre no painel, cole o endereço acima em **As músicas do Cris.** e clique em **Salvar seleção de músicas**. **Nothing Else Matters**, do Metallica, permanece como referência à música escolhida pela família para a cerimônia de despedida.

Não é necessário fornecer sua senha do Spotify. O visitante abre o player e toca em **play**; a reprodução disponível depende do Spotify, do navegador e do acesso de cada visitante. O player pode continuar aberto enquanto a pessoa percorre as lembranças.

## Os mapas estelares

- **Nascimento:** Cascavel, 18/12/1988, **11h00 da manhã**, horário confirmado pela família. O mapa foi recalculado para esse instante. Nessa data, o horário local correspondia a **UTC−02**, durante o horário de verão; portanto, 11h00 locais correspondem a 13h00 UTC.
- **Passagem:** Foz do Iguaçu, 19/01/2026, **17h45 locais — UTC−03**. As posições das estrelas são calculadas para esse instante; o desenho não afirma que elas eram visíveis à luz do dia.

Os dois mapas representam posições calculadas das estrelas em horários diurnos, sem afirmar que elas eram visíveis no céu iluminado pelo Sol.

Método, fontes e créditos dos dados estão em [docs/MAPAS-ESTELARES.md](docs/MAPAS-ESTELARES.md). As fotografias e a documentação de conteúdo estão descritas em [docs/CONTEUDO.md](docs/CONTEUDO.md).

## Salvar suas lembranças

No computador, os textos e decisões de moderação ficam em **`.local/memorial.sqlite`**. Esse banco é persistente: fechar e reabrir o site não apaga as homenagens. Para guardar uma cópia completa do banco local, encerre o servidor e copie a pasta `.local` para seu local de backup.

Use também a opção **Exportar relatos** no painel. Ela permite guardar os textos em um arquivo independente. O acesso administrativo fica em `.dev.vars`; mantenha esse arquivo privado.

O banco local e o banco do site publicado são independentes. Testes ou novas homenagens feitos em `localhost` não aparecem automaticamente na internet. Se houver conteúdo local que deva acompanhar a publicação, preserve o backup e combine a transferência desses dados antes da abertura pública. A publicação padrão aplica as migrações que incluem os nove relatos originais.

## Publicar no domínio

O site está preparado para **Cloudflare Workers Free + D1**, mantendo o domínio no Registro.br e a meta de **nenhuma assinatura mensal adicional**, dentro das cotas gratuitas. Os planos e seus limites podem mudar; confira as condições antes de ativar serviços adicionais. Esta configuração não exige Vercel, Supabase ou R2.

Para publicar, siga o passo a passo em **[docs/BACKEND.md](docs/BACKEND.md)**. Ele cobre a conta pessoal da Cloudflare, banco, proteção do formulário, credenciais administrativas e implantação. Use contas sob seu controle para manter o memorial independente do workspace da empresa.

**Se o memorial já estava publicado**, execute **`npm run db:prod` antes de `npm run deploy`**, a partir da pasta instalada e atualizada. A versão 2.2 inclui a migração `0003_more_family_stories.sql`, necessária antes do código novo. Use o mesmo banco e as mesmas credenciais; não refaça a configuração de acesso.

O domínio `cristiandopi.com.br` deve continuar sendo renovado no Registro.br. Só finalize o QR Code para gravação na lápide depois que **https://cristiandopi.com.br** abrir corretamente no celular, com o certificado HTTPS ativo e os fluxos de envio e aprovação conferidos.

Rodar o site em `localhost` não publica o memorial nem altera o DNS. Após a publicação, ele ficará hospedado na nuvem e não dependerá do computador pessoal ligado.

## Comandos de manutenção

| Comando | Finalidade |
| --- | --- |
| `npm run dev` | Desenvolver e usar a versão local com banco persistente |
| `npm run setup` | Criar ou substituir o acesso administrativo local |
| `npm run build` | Gerar o site estático em `out` |
| `npm start` | Servir localmente a versão já compilada, com a API |
| `npm test` | Verificar TypeScript e os testes do backend, das migrações e do atualizador |

Os procedimentos de publicação e backup do banco remoto ficam no guia técnico. A documentação oficial de custos está em [Cloudflare Workers](https://developers.cloudflare.com/workers/platform/pricing/) e [Cloudflare D1](https://developers.cloudflare.com/d1/platform/pricing/).
