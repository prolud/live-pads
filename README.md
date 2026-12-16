# Live Pads

Player de pads para tocar ao vivo. Publicado em <https://prolud.github.io/live-pads/>.

## Adicionando pads

Cada pack é uma pasta dentro de `pads/`, e cada arquivo (WAV ou MP3) tem o nome do tom:

```
pads/
├── Reawaken Foundations/
│   ├── A.mp3
│   └── C#.mp3
└── WARM/
    └── D.wav
```

* Tons aceitos: `C`, `C#`, `D`, `D#`, `E`, `F`, `F#`, `G`, `G#`, `A`, `A#`, `B`. Um arquivo com outro nome (por exemplo `Db.mp3`) faz o build falhar, com uma mensagem dizendo qual arquivo corrigir.
* Um pack não precisa ter todos os tons. Os que faltam aparecem desativados.
* O nome da pasta é o nome que aparece no app.
* Uma imagem `_cover.jpg` (ou `.png`/`.webp`) na pasta vira a capa do pack. Outros arquivos são ignorados.

No build, cada arquivo é convertido para AAC 256 kbps. A conversão descarta os primeiros 15 segundos, onde fica o fade de entrada que alguns pads trazem gravado, e usa os 3 minutos seguintes. O app aplica o próprio fade de entrada e repete esse trecho em loop sem emenda, então o fade de saída gravado no fim do arquivo também não entra. Arquivos com menos de 3 minutos e 15 segundos também funcionam, mas o trecho em loop fica mais curto.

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
