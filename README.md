# AgroPerda Visão — versão 1.2

**Novo na 1.2:** botão **Instalar no celular** e aviso de quando o app já funciona sem internet. O modelo de IA é o mesmo da 1.1.

Para publicar, arraste `AgroPerda_v1.2_publicar.zip` em https://app.netlify.com/drop, abra o link no celular e toque em **Instalar no celular**. No iPhone o botão mostra o passo a passo (o Safari não permite instalar direto).

Estima a perda de grãos na colheita a partir de uma foto de um gabarito de área conhecida colocado no solo.
Projeto acadêmico (UFMT). App web instalável (PWA), sem servidor, sem conta e com IA rodando no próprio aparelho.

## Como rodar no computador
1. Tenha o Python instalado.
2. Dê dois cliques em `iniciar.bat` (ou rode `python server.py`).
3. Abra http://localhost:8123 e toque em **Foto de exemplo** e **Detectar grãos**.

Abrir o `index.html` direto pelo arquivo não funciona: o navegador exige um servidor.

## Como instalar no celular
O modo offline exige endereço **https**. Publique o conteúdo desta pasta no Netlify ou no GitHub Pages,
abra o link no celular com internet uma vez e use "Adicionar à tela inicial". Depois funciona sem sinal.

## Uso
1. Escolha cultura e gabarito, confira o PMS e a produtividade.
2. Fotografe de cima, com o gabarito inteiro. O gabarito deve ser **branco**.
3. Confira o contorno azul; se errar, use **Ajustar cantos**.
4. **Detectar grãos** (com "Usar a IA treinada" ligado; a primeira vez demora mais) e corrija tocando na foto. A contagem confirmada é a que vale.
5. **Somar ao talhão** para cada ponto amostrado e copie o relatório.

Se a cor automática errar, marque 3 ou mais grãos, ligue "Procurar pela cor dos grãos que eu marquei" e detecte de novo.

## Premissas (confirmar)
- A medida do gabarito é a **interna** (abertura): 15 × 10 cm = 0,015 m². Se for a externa, altere `js/config.js`.
- PMS padrão (valores típicos, não pesquisados para variedades específicas): soja 160 g, milho 320 g,
  gergelim 3,2 g, mungo verde 50 g, mungo preto 45 g.

## A IA desta versão
YOLO11n ajustado a partir de pesos pré-treinados, uma classe ("grão"), arquivo `model/grao.onnx`.
Usada para mungo verde, mungo preto e soja no gabarito 15 × 10 cm. Nos outros casos o app usa cor e forma.
É um **pré-treino de demonstração**.

- Treino: 16 fotos de campo + montagens artificiais (recortes de mungo das fotos de treino e de soja do dataset).
- Teste: 6 fotos nunca usadas no treino, medidas com o código do app (`node treino/avaliar.mjs`).

| Método | Grãos marcados | Sugeridos | Certos | Encontrados | Sugestões corretas |
|---|---|---|---|---|---|
| Cor e forma (sem IA) | 46 | 82 | 40 | 87% | 49% |
| IA (modelo criado na 1.1) | 46 | 45 | 42 | 91% | 93% |

Quase toda a diferença nas sugestões erradas vem de uma foto com palha densa (cor: 39 sugestões; IA: 2, para 3 grãos).

**Como ler estes números**
- As marcações de referência foram feitas visualmente por IA, sem conferência em campo. Revisar `treino/datasets/campo/marcacoes.txt`.
- As fotos de teste são do mesmo local e dia das de treino; em outra lavoura o resultado deve ser pior.
- São só 6 fotos.
- **Soja nunca foi testada em foto de campo.** Milho e gergelim não têm modelo.
- Câmera, instalação e velocidade não foram testadas em celular real (no computador, cerca de 1 s por foto).
- A foto de exemplo é uma das 6 de teste.

## Refazer o treino
Python 3.12 e placa NVIDIA. Instale o PyTorch e `treino/requirements.txt`, depois:

    python treino/preparar.py
    python treino/treinar.py

## Fontes e licenças
- Soja: Rafiullah Rafi, "Soybean Seed Image Dataset for Healthy and Damaged Seed Detection",
  Mendeley Data, v3, https://doi.org/10.17632/65rzpcgbp4.3, CC BY 4.0. Mudança: grãos recortados e colados sobre solo.
  O arquivo baixado traz apenas imagens, sem marcações.
- Ultralytics YOLO11 (código, pesos base e modelo treinado): AGPL-3.0. Rever antes de uso comercial.
- ONNX Runtime Web (`vendor/`): Microsoft, licença MIT.

## Premissas e limites do app
- A medida do gabarito é a interna (15 × 10 cm = 0,015 m²); confirmar. Gabarito branco.
- PMS padrão são valores típicos, não pesquisados por variedade.

## Testes
`npm test`: fórmula, média, gabarito e detecção por cor em imagem sintética.
