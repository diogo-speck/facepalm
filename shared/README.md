# shared/

Arquivos compartilhados entre a versão Android e a versão web
(conforme `docs/ideas.md`).

Hoje a pasta está vazia: a versão web usa diretamente os arquivos
originais do Android — por exemplo, o mascote
`android/app/src/main/res/drawable/androidfacepalm.png` é referenciado
por `web/index.html` sem cópia — e ainda não há nenhum arquivo
compartilhado de fato.

Quando surgir algo usado pelos dois lados (ex.: catálogo da loja,
textos, constantes de equilíbrio), ele deve viver aqui, e as duas
versões passam a importar dele em vez de duplicar.
