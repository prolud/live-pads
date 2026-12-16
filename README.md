# Live Pads

Player de pads para tocar ao vivo. Publicado em <https://prolud.github.io/live-pads/>.

## Adicionando pads

Cada pack é uma pasta dentro de `pads/`, e cada arquivo tem o nome do tom:

```
pads/
├── SHIMMER/
│   ├── A.wav
│   └── C#.wav
└── WARM/
    └── D.wav
```

* Tons aceitos: `C`, `C#`, `D`, `D#`, `E`, `F`, `F#`, `G`, `G#`, `A`, `A#`, `B`. Um arquivo com outro nome (por exemplo `Db.wav`) faz o build falhar, com uma mensagem dizendo qual arquivo corrigir.
* Um pack não precisa ter todos os tons. Os que faltam aparecem desativados.
* O nome da pasta é o nome que aparece no app.

No build, cada WAV é convertido para AAC 256 kbps (bem menor, sem diferença audível em pads). Os WAV ficam só no repositório.

## Publicação

Todo push na `master` roda o workflow `.github/workflows/deploy.yml`, que gera o site e publica no GitHub Pages.

Configuração única no GitHub: **Settings → Pages → Source: GitHub Actions**.

## Rodando localmente

```bash
npm install
npm run dev      # converte os pads e abre em http://localhost:3000
npm run build    # gera o site estático em out/
npm start        # serve a pasta out/
```

## No palco (iPhone)

* Abra o site no Safari e use **Compartilhar → Adicionar à Tela de Início**. Instalado assim, o iOS não apaga os pads guardados.
* Em cada pack, toque em **Save offline** para guardar os pads no aparelho.
* O indicador **Screen on** no topo mostra que a tela não vai apagar sozinha.
