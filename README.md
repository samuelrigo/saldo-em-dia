# saldo em dia

PWA de finanças pessoais com **saldo diário projetado**. Você lança entradas, saídas, gastos do dia a dia, economias e compras no cartão; o app mostra o saldo de cada dia daqui pra frente, com os dias negativos em vermelho e os de saldo baixo em amarelo — e dá pra testar "se eu comprar isso e segurar os gastos nos próximos dias, o saldo volta?".

**Demo:** [saldo-em-dia-eight.vercel.app](https://saldo-em-dia-eight.vercel.app) — sem login, com dados fictícios salvos só no seu navegador.

## Funcionalidades

- **Lançamentos** únicos, mensais, semanais, diários (com data final opcional) e parcelados (o total é dividido entre as parcelas; centavos que sobram vão nas primeiras)
- **Editar ou excluir uma ocorrência** de um lançamento que se repete: somente esta, esta e as próximas, ou todas
- **Cartões de crédito** com dia de fechamento e vencimento: cada compra cai no vencimento da fatura certa (parcelas, uma por fatura)
- **Previsão de diário:** gastos do dia a dia divididos por dia e descontados do saldo de hoje em diante; dá para zerar ou mudar a previsão de dias específicos para simular uma compra
- **Economias** saem do saldo da conta e são acumuladas à parte ("guardado")
- **Tags** com cor e regras de cálculo por tag (ex.: gasto reembolsável fora do custo de vida)
- **Scroll infinito** entre meses e anos, carregando os meses aos poucos; resumo anual com saldo final e menor saldo de cada mês
- **Horizonte de saldos:** 12 meses lado a lado, um dia por linha
- **Totais do mês:** sobra, taxa de economia, custo de vida, diário médio, para onde foi o que entrou
- **Lançamento rápido:** "continuar adicionando" para lançar vários seguidos só no teclado
- Backup JSON e importação de CSV
- **Celular:** um mês por vez, filtro por tipo e troca de tipo arrastando para o lado
- Instalável e offline (PWA), tema claro/escuro
- **Modo com servidor (Supabase):** login sem cadastro público, troca de senha obrigatória no primeiro acesso e dados separados por usuário

## Decisões técnicas

- **Regras, não ocorrências:** cada lançamento guarda sua regra de repetição e as exceções por data; as ocorrências são geradas na hora do cálculo (`src/core/expandir.ts`).
- **Motor puro e testado:** `src/core/` não depende de React nem do banco. `projetar()` é uma função pura coberta por testes (Vitest), incluindo casos de borda: dia 31 em mês curto, parcelas, faturas de cartão, exceções e edição de ocorrências.
- **Dinheiro em centavos inteiros** e **datas como string ISO** (`AAAA-MM-DD`), sem `Date` com fuso, para evitar erro de arredondamento e o bug do "dia anterior".
- **Repositório trocável:** a store fala com uma interface `Repositorio`, com uma implementação local (Dexie/IndexedDB) e outra no Supabase.
- **Atualização otimista:** a interface muda na hora; as gravações entram numa fila e, se falharem, o estado volta e aparece um aviso.
- **Segurança no banco:** políticas RLS em `supabase/schema.sql` garantem que cada usuário só lê e altera as próprias linhas.
- **Stack:** Vite, React, TypeScript, Zustand, Tailwind CSS, Dexie, Supabase (Auth + Postgres), vite-plugin-pwa, Vitest.

## Rodando

```bash
npm install
npm run dev        # desenvolvimento (sem .env.local: modo local, dados no navegador)
npm test           # testes
npm run build:demo # demo com dados fictícios em dist-demo/ (é o que a Vercel publica)
npm run build      # build de produção (PWA) em dist/
```

### Com Supabase (opcional)

1. Crie um projeto no [Supabase](https://supabase.com) e rode `supabase/schema.sql` no SQL Editor.
2. Em Authentication, desligue o cadastro público e crie os usuários manualmente (marcando *Auto Confirm*).
3. `cp .env.example .env.local` e preencha a URL do projeto e a chave **publishable/anon** (nunca a `service_role`).
4. Para pedir troca de senha no primeiro acesso de um usuário:
   ```sql
   update auth.users
   set raw_user_meta_data = coalesce(raw_user_meta_data, '{}'::jsonb) || '{"trocar_senha": true}'
   where email = 'pessoa@exemplo.com';
   ```
