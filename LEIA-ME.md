# Mais de 2,5

Escolhe todos os dias até 5 jogos de futebol com maior probabilidade de terem mais de 2,5 golos. O botão no topo muda para mais de 1,5.

## Pôr a funcionar (uma só vez)

1. Extraia o ficheiro .zip para uma pasta no computador.
2. Em github.com, crie um repositório novo, **público**, por exemplo `mais-de-15`, sem acrescentar ficheiros.
3. Na página do repositório, escolha **uploading an existing file** e arraste **tudo o que está dentro** da pasta extraída, incluindo a pasta `.github`. Carregue em **Commit changes**.
4. Vá a **Settings > Pages** e, em **Source**, escolha **GitHub Actions**.
5. Vá a **Actions > Atualizar aplicação > Run workflow**. A primeira vez demora alguns minutos, porque analisa dez épocas. Se já lá estiver uma tentativa falhada de antes do passo 4, ignore-a.
6. O endereço da aplicação aparece em **Settings > Pages**.

## Instalar

- **Android:** abra o endereço no Chrome, menu de três pontos, **Adicionar ao ecrã principal** ou **Instalar**.
- **Windows:** abra o endereço no Edge ou no Chrome e carregue no ícone de instalar, na barra de endereço.

## As regras

Cada equipa precisa de pelo menos 8 jogos na época atual. No topo do ecrã escolhe-se uma de três opções.

**As 4 regras**
1. Cada equipa marca, em média, pelo menos 1 golo por jogo.
2. Pelo menos 80% dos jogos entre as duas (até 10, no mínimo 4) tiveram 2 ou mais golos.
3. Forma recente: pelo menos 4 dos últimos 5 jogos de cada equipa tiveram 2 ou mais golos.
4. A odd tem de dar vantagem: a probabilidade estimada é maior do que 1 a dividir pela odd. Exemplo: 1,15 exige 87% de acerto. Esta verifica-se quando escreve a odd da sua casa.

**Regra anterior**
- A liga e as duas equipas têm 2 ou mais golos em pelo menos 75% dos jogos.
- Os jogos de cada equipa têm, em média, mais de 2,5 golos.
- Cada equipa marca na 1.ª parte em pelo menos 50% dos jogos.

**As duas juntas:** o jogo cumpre todas as condições.

A **odd mínima** é 1 a dividir pela probabilidade estimada. Abaixo dela, a aposta perde dinheiro a longo prazo.

Em **Momento da aposta**, pode ver a odd mínima para um jogo que continue 0–0 aos 10, 15 ou 20 minutos. Depende só do tempo sem golos; não segue as odds das casas.

## Ténis

Mostra os jogos ATP e WTA do dia com a probabilidade de cada jogador ganhar e a odd mínima. Com a odd da sua casa, diz se vale a pena. Por trás, compara força, piso, serviço e resposta, últimos resultados, confronto direto, ranking e idade.

Os jogos do dia vêm da Live Tennis API (plano gratuito). A chave fica guardada no GitHub, em Settings > Secrets and variables > Actions, com o nome `TENIS_KEY`. Nunca a escreva num ficheiro.

Resultados recentes: stats.tennismylife.org, só para uso pessoal, educativo e não comercial; os ficheiros originais não são republicados. Resultados até 2024: Jeff Sackmann, Tennis Abstract, CC BY-NC-SA 4.0. Não ponha publicidade nem cobre por esta aplicação sem autorização deles.

## Atualização

Corre sozinha duas vezes por dia, de manhã cedo e ao fim da tarde. A fonte publica os jogos do fim de semana à sexta e os do meio da semana à terça.
