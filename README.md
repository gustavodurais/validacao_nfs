# Conferência de NFS-e (Notas Fiscais de Serviço)

Ferramenta web que confere notas fiscais de serviço emitidas pelas prefeituras contra a planilha de controle da empresa e aponta divergências de número, CNPJ, valor, data e retenções de impostos.

Eu a construí para um problema real do setor fiscal: cada prefeitura gera a NFS-e num layout diferente (XML ou PDF), e conferir nota por nota à mão contra o controle interno é lento e fácil de errar.

## O que faz

- **Lê XML e PDF de várias prefeituras.** O XML é lido por tags configuráveis na própria tela. O PDF é lido com PDF.js e expressões regulares com padrões específicos por município (Joinville, Barueri, Curitiba, Ji-Paraná e outros) e para notas de MEI.
- **Compara com a planilha de controle** (CSV ou Excel), com mapeamento de colunas configurável.
- **Normaliza os dados antes de comparar:** datas (dd/mm/aaaa → aaaa-mm-dd), valores monetários (1.090,15 → 1090.15), números de nota (202500001576 → 1576) e CNPJ/CPF sem pontuação.
- **Confere as retenções** de INSS, PIS, COFINS, CSLL, ISS e IR.
- **Identifica a filial tomadora** pelo CNPJ e separa tomador de prestador.
- **Classifica cada item** como conferido, divergente ou ausente em um dos lados, com filtros e painel de depuração que mostra qual padrão extraiu cada campo.
- **Exporta o resultado** para Excel ou CSV.

## Tecnologias

JavaScript (sem build), HTML, CSS, Bootstrap 5, [PDF.js](https://mozilla.github.io/pdf.js/), PapaParse e SheetJS (xlsx). Roda inteiro no navegador: nenhum arquivo é enviado a servidor.

## Como usar

1. Baixe o repositório e abra o `index.html` no navegador (ou publique a pasta no GitHub Pages).
2. Em `script.js`, no topo, troque `CNPJ_FILIAL_1` e `CNPJ_FILIAL_2` pelos CNPJs da sua empresa. Os que estão no código são fictícios.
3. Envie os XMLs/PDFs das prefeituras e a planilha de controle e clique em processar.

## Limitações conhecidas

- A extração de PDF depende do layout de cada prefeitura. Um município novo pode exigir um padrão novo.
- PDFs escaneados (imagem, sem texto) não são lidos, porque não há OCR.
- Não há testes automatizados: os testes foram feitos manualmente, com notas reais.

## Privacidade

Como tudo roda no navegador, as notas e a planilha não saem do computador de quem usa. Esta versão pública não contém dados de empresas nem de notas: os CNPJs de exemplo são fictícios.
