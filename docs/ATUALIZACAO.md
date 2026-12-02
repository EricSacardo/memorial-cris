# Atualizar uma instalação existente para 2.2

Use este caminho se o memorial **2.0 ou 2.1 já está funcionando no seu computador**, ou se precisar reaplicar o pacote 2.2. Ele mantém a pasta instalada, a chave de acesso, os relatos, as aprovações e a configuração do domínio. **Não execute `npm run setup` novamente para atualizar.**

1. Na janela em que o site está rodando, pressione **Ctrl+C** para encerrar o servidor. Feche também os arquivos do projeto que estiver editando.
2. **Extraia o ZIP novo inteiro em outra pasta**, fora da pasta já instalada. Não extraia por cima do projeto antigo.
3. Na **pasta nova**, dê dois cliques em **ATUALIZAR.bat**.
4. Quando ele pedir, cole o caminho completo da **pasta antiga que você já usa**, aquela que contém `INICIAR.bat` e `package.json`. Você pode copiar esse caminho pela barra de endereços do Explorador de Arquivos. Aspas ao redor do caminho são aceitas.
5. Aguarde a mensagem **Atualização concluída**. O programa informa onde guardou a cópia dos arquivos substituídos.
6. Volte à **pasta antiga, agora atualizada**, e abra **INICIAR.bat**. Acesse **http://localhost:3000**; se o navegador mostrar a aparência antiga, pressione **Ctrl+F5**. O painel continua em **http://localhost:3000/admin**, com a mesma chave.

O atualizador usa o Node.js que já está instalado. Ele não baixa pacotes, não instala dependências, não executa SQL e não publica o site. As dependências da versão 2.2 são as mesmas de 2.0 e 2.1. Em uma instalação íntegra feita com o iniciador anterior, ele confere o lock, o marcador e as versões instaladas antes de atualizar o pequeno marcador do iniciador, evitando uma reinstalação desnecessária. Se essa conferência não for possível, ele informa isso na tela; nesse caso, abra um terminal na pasta instalada e use **`npm run dev`** para reiniciar sem instalar pacotes.

## O que chega na versão 2.2

A atualização inclui os relatos de **Cátia Juliana Piovesan Calegaro, Anacarla e Denice**, completando **nove homenagens originais da família**. O carrossel central passa a reunir trechos de diversas vozes, sempre com autoria identificada. O mapa do nascimento às 11h00 e a playlist TUT continuam no projeto.

Os arquivos TXT e o DOCX recém-recebidos são incluídos em `relatos-originais`. A migração **`0003_more_family_stories.sql`** é copiada junto com o aplicativo. **No próximo início local**, o próprio memorial aplica essa migração uma única vez: acrescenta os três relatos e identifica os originais por uma chave estável, preservando as publicações dos visitantes, os textos editados e as decisões de aprovação ou retirada existentes. O atualizador não abre nem modifica o banco durante a cópia.

## O que fica preservado

| Item | Comportamento |
| --- | --- |
| Acesso administrativo | Preserva `.dev.vars`; não gera outra chave |
| Textos, decisões e música salva | Preserva toda a pasta `.local`, incluindo `memorial.sqlite` |
| Banco e domínio Cloudflare | Preserva `wrangler.jsonc`, com os IDs, domínios e configurações que você já colocou |
| Dependências instaladas | Preserva `node_modules`; só pode atualizar `.cris-lock.sha256` após conferir que as dependências continuam iguais |
| Originais recebidos | Copia os novos TXT/DOCX. Se um arquivo de mesmo nome já existir e tiver conteúdo diferente, preserva o instalado e informa o nome na tela |
| Arquivos pessoais extras | Mantém arquivos que não fazem parte da lista de arquivos novos do aplicativo |

O código, as imagens, os mapas, a documentação e a versão compilada em `out` são atualizados. Antes de substituir qualquer arquivo, o programa guarda sua versão anterior em **`.cris-update-backups`**, dentro da pasta instalada. O backup inclui `manifest.json`, com a lista e os hashes dos arquivos. **Essa cópia cobre os arquivos substituídos do aplicativo; não é um backup do banco.** Para guardar também seus relatos, encerre o servidor e copie `.local` para seu local habitual de backup.

Se aparecer **Original preservado**, o arquivo local não foi sobrescrito: pode conter suas anotações. A versão recebida nesta atualização continua disponível em `relatos-originais` na **pasta nova extraída**. O aviso não impede atualizar os demais arquivos nem pede outra configuração de acesso. Quando houver backup da atualização, os nomes preservados também constam no manifesto.

Se ocorrer um erro durante a cópia, o programa tenta restaurar os arquivos que já havia substituído e informa o resultado e o caminho do backup. Se a janela for fechada ou o computador desligar no meio da atualização, a cópia anterior permanece disponível em `.cris-update-backups`; consulte o manifesto e peça orientação antes de reiniciar. Não copie `.dev.vars`, `.local` ou `wrangler.jsonc` da pasta nova para a antiga.

## Playlist TUT

Desde a versão 2.1, esta playlist é usada como música inicial quando nenhuma escolha foi salva no painel:

**https://open.spotify.com/playlist/7vcavs6zf0eYz9CjHrnKei**

Se você já tinha salvo outra música ou playlist, sua escolha é preservada. Para usar a TUT, entre no painel, vá à seção **As músicas do Cris.**, cole esse endereço e clique em **Salvar seleção de músicas**. Se houver um site publicado, a escolha feita no painel local e a do painel na internet são independentes.

## Se o memorial já estiver publicado

A atualização acima altera apenas os arquivos do computador. O site na Cloudflare continua como estava até uma nova publicação feita a partir da **pasta instalada e atualizada**, que preservou seu `wrangler.jsonc`. Para a versão 2.2, aplique primeiro a migração nova no banco remoto e só então publique:

```powershell
npm run db:prod
npm run deploy
```

**A ordem é importante:** `db:prod` aplica a migração 0003 antes de o código novo usar a identificação dos relatos. O comando usa o banco já configurado; não crie outro banco, não refaça o acesso e não importe os relatos manualmente. Se a migração já tiver sido aplicada, o controle de migrações evita repeti-la. Os procedimentos completos estão em [BACKEND.md](BACKEND.md). As aprovações e os envios do banco local e do banco publicado continuam independentes.

## Alternativa pelo terminal

Na pasta **nova** extraída:

```powershell
node scripts/update-project.mjs --target "C:\Users\SeuNome\Pictures\Cris\memorial-cris"
```

Substitua o caminho pelo da sua instalação. O atualizador aceita instalações **2.0.0, 2.1.0 ou 2.2.0** do mesmo projeto e aplica somente o pacote **2.2.0**. Ele interrompe o processo se as dependências ou uma migração existente forem diferentes, se o pacote estiver incompleto, se as pastas estiverem uma dentro da outra ou se encontrar links de pasta nos arquivos a substituir. Não apaga o banco nem tenta resolver essas diferenças automaticamente.

O helper foi verificado com testes de atualização a partir das três versões, arquivos TXT/DOCX, preservação de originais alterados, banco SQLite e restauração após falha em ambiente Linux. Esses testes usam pastas temporárias e não instalam dependências. O iniciador `.bat` foi preparado para o Windows, mas não foi executado nativamente no Windows neste ambiente.
