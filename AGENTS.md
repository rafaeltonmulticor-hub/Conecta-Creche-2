# Diretrizes de Desenvolvimento

A partir de agora, em toda alteração que envolver banco de dados (Supabase/PostgreSQL), as seguintes regras devem ser seguidas:

1. **Geração de SQL**: Fornecer o SQL completo e pronto para rodar no Supabase.
2. **Identificação do SQL**: Informar claramente se é `CREATE TABLE`, `ALTER TABLE`, `CREATE POLICY`, `INDEX`, `TRIGGER`, etc.
3. **Organização**: Entregar o SQL separado por etapa, em blocos organizados.
4. **Ordem de Execução**: Indicar a ordem exata em que o SQL deve ser executado.
5. **Segurança de Dados**: Evitar quebrar dados ou funcionalidades já existentes.
6. **Documentação de Arquivos**: Explicar quais arquivos/telas/componentes do app foram alterados.
7. **Documentação de UI**: Descrever botões, abas, menus ou telas novas.
8. **Princípios**: Priorizar simplicidade, funcionamento real e escalabilidade.
9. **Implementação Prática**: Focar em implementação prática, não apenas explicações.
10. **Necessidade de SQL**: Se uma etapa não precisar de SQL, informar explicitamente.
