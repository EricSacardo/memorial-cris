# Administração e publicação do memorial

O site usa Next.js para gerar arquivos estáticos. As fotografias e os mapas já fazem parte desses arquivos. A API usa Cloudflare Workers e D1 para guardar os textos, a aprovação da família e a configuração do Spotify. R2 é opcional e vem desativado; não é necessário para publicar textos ou exibir as fotos já fornecidas.

## Rodar no computador

Requisito: Node.js 22.13 ou mais recente. Recomendado: Node.js 24 LTS.

```powershell
npm ci
npm run setup
npm run dev
```

Abra `http://localhost:3000`. O painel fica em `http://localhost:3000/admin/`.

`npm run dev` inicia o Next.js na porta interna 3001 e o memorial com a API na porta 3000. Use a porta **3000**: a página padrão do Next.js isolada na 3001 não oferece o banco de dados. O computador guarda os relatos em `.local/memorial.sqlite`. Esse banco persiste ao fechar e reabrir o programa.

As configurações privadas ficam em `.dev.vars`. Esse arquivo e a pasta `.local` estão excluídos do Git e do pacote de entrega. Reinicie o servidor depois de trocar as credenciais.

O setup gera uma **chave de acesso aleatória de 256 bits**, começando por `cris_`, e mostra a chave uma única vez no terminal. Guarde-a no seu gerenciador de senhas e use-a no painel. Somente seu hash é salvo; não existe uma senha padrão no código. Se perder a chave, execute `npm run setup` novamente: isso cria outra chave e outro segredo de sessão, invalidando os acessos anteriores depois que o servidor for reiniciado. Para trocar também o acesso publicado, atualize os dois segredos de produção.

Essa chave é gerada por um gerador criptográfico; não é uma senha escolhida por uma pessoa. Isso permite uma verificação SHA-256 rápida no Worker, com comparação sem saída antecipada e limite de tentativas, sem depender de uma derivação de senha que possa ultrapassar o orçamento de CPU do plano gratuito. Não substitua o gerador por uma senha curta ou previsível.

Para conferir a compilação final:

```powershell
npm run build
npm start
```

O servidor local escuta somente no próprio computador. Ele não publica o site na internet. No modo local, o formulário funciona sem Turnstile para permitir a avaliação completa do envio e da moderação. Esse modo é sinalizado pela API e não pode ser ativado no Worker publicado por uma variável de texto ou por um visitante.

## Funcionamento das lembranças

- Visitantes informam nome, relação, título opcional e lembrança, e autorizam a publicação.
- O servidor recebe o texto como **pendente**. Nem um campo alterado no navegador permite publicá-lo diretamente.
- O painel permite ler, aprovar, retirar, editar e publicar novos textos. A aprovação e a retirada aparecem na próxima atualização da página pública.
- As nove homenagens fornecidas pela família estão protegidas contra exclusão acidental. É possível editá-las e retirá-las do memorial. Os textos recebidos continuam preservados nos arquivos originais.
- A ordem é numérica. Os relatos iniciais usam 10, 20, 35, 36, 40, 50, 60, 70 e 80; a posição 30 fica disponível para o relato de Eric. Novas lembranças de visitantes usam 1000.
- Não há e-mails automáticos, pagamento, anúncios ou necessidade de cadastro de visitante.
- O site busca as publicações aprovadas no banco. Ele não recoloca automaticamente um texto retirado pelo administrador.

## Publicar na Cloudflare

Esta etapa exige acesso à **sua** conta Cloudflare. Ela não foi executada pelo simples fato de criar este pacote. O domínio permanece registrado no Registro.br.

1. Crie ou acesse uma conta Cloudflare e mantenha Workers no plano **Free**. Não é necessário ativar R2.
2. Na pasta do memorial, autentique o Wrangler:

   ```powershell
   npx wrangler login
   ```

3. Crie o banco de dados:

   ```powershell
   npx wrangler d1 create cris-memorial
   ```

   Copie o `database_id` retornado para o campo `database_id` em `wrangler.jsonc`, substituindo `SUBSTITUA_PELO_ID_DO_D1`. O nome do binding deve continuar **DB**. Se já existir um banco deste memorial, reutilize o ID dele.

4. No painel Cloudflare, crie um widget **Turnstile** do tipo Managed para o endereço `cristiandopi.com.br` e para o endereço `workers.dev` do projeto se também for usado. Coloque a chave pública em `vars.TURNSTILE_SITE_KEY` de `wrangler.jsonc`. Guarde a chave secreta como `TURNSTILE_SECRET` no Worker. O formulário utiliza a ação `tribute`; o servidor valida essa ação e o hostname recebido do serviço.

5. Aplique as migrações ao banco remoto. Elas importam os seis relatos iniciais e os três acrescentados na versão 2.2, sem sobrescrever edições ou decisões de moderação já registradas:

   ```powershell
   npm run db:prod
   ```

6. Compile e publique os arquivos:

   ```powershell
   npm run deploy
   ```

7. Cadastre os segredos de administração no Worker. Os valores `ADMIN_PASSWORD_HASH` (verificador da chave) e `SESSION_SECRET` são produzidos pelo `npm run setup` em `.dev.vars`. Use o painel Cloudflare → Worker → Settings → Variables and Secrets, marcando ambos como **Secret**. Também cadastre `TURNSTILE_SECRET` como Secret. Não use o campo `vars` do arquivo de código para esses valores.

   É possível enviar somente esses segredos por entrada padrão ao Wrangler; o arquivo `.dev.vars` nunca deve ir para `public`, para `out` ou para um repositório. Não coloque a senha/chave de acesso original nas variáveis de produção, apenas o verificador produzido pelo setup.

8. No endereço `workers.dev` retornado, confira a página, o login, um envio pendente e sua aprovação. Depois associe o domínio próprio conforme a seção seguinte.

Sem credenciais de administrador ou sem Turnstile em produção, o formulário informa indisponibilidade e o servidor recusa os envios. O memorial e as fotografias continuam acessíveis; não aparece uma mensagem falsa de sucesso.

## Associar cristiandopi.com.br

O registro e a renovação do domínio continuam no Registro.br. Para usar um **Custom Domain** de Workers, adicione o domínio à sua conta Cloudflare e siga os nameservers específicos que ela fornecer. Os valores de DNS variam por conta e não devem ser inventados.

Ao importar a zona DNS, preserve os registros que já existam e que você use. No Registro.br, altere os servidores DNS para os dois endereços mostrados pela Cloudflare. Quando a zona estiver ativa, entre no Worker → Settings → Domains & Routes → Add → Custom Domain e informe `cristiandopi.com.br`. A Cloudflare configura o registro correspondente e o certificado HTTPS.

Na zona do domínio, abra **SSL/TLS → Edge Certificates** e ative **Always Use HTTPS**. O certificado e o redirecionamento são configurações diferentes: antes de usar o painel, confirme que `http://cristiandopi.com.br/admin/` redireciona para `https://cristiandopi.com.br/admin/`. Isso mantém a chave e os formulários no transporte HTTPS. Use sempre o endereço HTTPS no QR Code.

O código não faz essas alterações de conta ou DNS automaticamente. O QR Code definitivo deve apontar para `https://cristiandopi.com.br/`, depois de validar esse endereço em um celular.

## Atualizar um site já publicado para 2.2

Depois de atualizar os arquivos na pasta já configurada, guarde um backup e aplique a nova migração **antes** de publicar o código atualizado:

```powershell
npm run backup:prod
npm run db:prod
npm run deploy
```

Guarde o `backup-cris.sql` gerado em um local seu; preserve ou renomeie um backup anterior antes de gerar outro. Use o mesmo banco e o mesmo `wrangler.jsonc` da instalação publicada. Não crie outro banco nem execute novamente a configuração de acesso.

A migração `0003_more_family_stories.sql` acrescenta uma origem estável (`source_key`) a cada homenagem fornecida pela família e inclui Anacarla, Cátia e Denice. Os IDs dos três novos textos são atribuídos pelo banco: se visitantes já ocuparem os IDs 7, 8 e 9, seus relatos continuam intactos e os novos recebem outros IDs. As edições, retiradas, posições, configurações de música e sessões existentes são preservadas. A origem serve à associação de trechos no carrossel e não pode ser escolhida pelo formulário de visitante ou alterada pelo painel.

No computador, a migração é aplicada automaticamente no próximo início do servidor. No site publicado, `npm run db:prod` aplica somente as migrações ainda pendentes. A aplicação da migração torna os três novos relatos aprovados disponíveis ao site; nenhuma homenagem anteriormente retirada volta a ser publicada. As três novas também podem ser editadas ou retiradas pelo painel. Reiniciar o servidor ou reaplicar as migrações pelo comando acima não duplica os textos.

## Música

O padrão da versão 2.1 é a playlist **TUT**, escolhida pela família: https://open.spotify.com/playlist/7vcavs6zf0eYz9CjHrnKei. O campo vazio no painel usa esse padrão. Uma seleção já salva no banco continua sendo respeitada; para trocá-la, cole o link da TUT na seção **As músicas do Cris.** e salve.

No painel, cole o link de uma playlist pública do Spotify. Não informe login, senha, token pessoal nem chave de API do Spotify. Também são aceitos links de música, álbum ou artista.

O player é carregado por escolha do visitante. O comportamento de reprodução depende do Spotify e do navegador; áudio automático e música completa para todos os visitantes não são garantidos pelo Embed. O memorial não hospeda cópias das músicas.

## Backups

O botão **Exportar relatos** no painel baixa um JSON com todos os textos, os estados de aprovação e as configurações. Esse arquivo não contém senhas nem sessões. Para um backup completo do banco remoto:

```powershell
npm run backup:prod
```

Esse comando cria `backup-cris.sql`. Guarde-o, junto com o pacote do projeto, em dois locais seus. No uso local, feche o servidor antes de copiar a pasta `.local` para que a cópia do SQLite esteja consistente. Se habilitar R2 no futuro, faça também uma cópia separada dos arquivos do bucket: o JSON e o SQL não contêm os bytes das imagens ou vídeos.

## Anexos de visitantes, opcionais

A versão entregue recebe novas homenagens em **texto**; a galeria contém as fotografias originais. Isso dispensa ativar R2 e mantém a configuração mais simples.

A API já suporta mídia se um bucket R2 for explicitamente adicionado como binding `MEDIA`. Nesse caso, os limites da API são quatro arquivos, 10 MiB por arquivo e 20 MiB no total; formatos JPG, PNG, WebP, MP4 e WebM. O tipo é verificado nos bytes. Arquivos pendentes só podem ser lidos pelo administrador, e toda leitura passa pelo estado atual da aprovação. Ao receber a configuração de mídia ativa, o formulário atual oferece uma fotografia em JPG, PNG ou WebP. Múltiplos anexos e vídeos exigem ampliar esse campo da interface. A ativação do R2 tem condições próprias de plano/faturamento e não faz parte da configuração padrão.

## Validação realizada e limites

`npm run test:backend` verifica o fluxo de moderação, a proteção dos nove originais, a edição, a reserva da posição de Eric, a separação entre dados públicos e privados, a sessão, a revogação no logout, a proteção de origem dos formulários, os limites de envio, os links de Spotify e o comportamento opcional de mídia. `node --test tests/migrations.test.mjs` verifica a atualização de um SQLite real já usado, incluindo IDs 7 a 10 ocupados, textos editados ou retirados, mídia, música e sessão administrativa existentes. Os testes de reinício confirmam que os textos não duplicam e que uma homenagem retirada não reaparece.

O banco e o serviço de Turnstile em uma conta real só podem ser validados depois da publicação nessa conta. Os testes locais simulam a resposta externa do Turnstile; eles não afirmam que as chaves de produção já foram configuradas.

As cotas do plano Free são compartilhadas pela conta. Quando uma cota é alcançada, a funcionalidade dinâmica pode ficar indisponível até o restabelecimento do limite. Este pacote não altera a conta para um plano pago e não cadastra meio de pagamento.

## Referências técnicas

- Cloudflare Workers, preços: https://developers.cloudflare.com/workers/platform/pricing/
- Cloudflare Workers, limites: https://developers.cloudflare.com/workers/platform/limits/
- Cloudflare D1, preços: https://developers.cloudflare.com/d1/platform/pricing/
- Cloudflare D1, migrações: https://developers.cloudflare.com/d1/reference/migrations/
- Cloudflare Workers, domínio próprio: https://developers.cloudflare.com/workers/configuration/routing/custom-domains/
- Turnstile, validação no servidor: https://developers.cloudflare.com/turnstile/get-started/server-side-validation/
- Spotify, API do Embed: https://developer.spotify.com/documentation/embeds/references/iframe-api
- Next.js, exportação estática: https://nextjs.org/docs/app/guides/static-exports

Documentação preparada em 30/11/2026. As condições dos serviços podem mudar; o código e os dados permanecem portáveis.
