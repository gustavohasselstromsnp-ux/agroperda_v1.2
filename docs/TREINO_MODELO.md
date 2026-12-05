# Próxima etapa: treinar um modelo de IA

O app já traz (desde a versão 1.1) um pré-treino (ver README e a pasta `treino/`). Este guia é para ampliá-lo.

## 1. Fotos
- Meta inicial: 200 fotos por cultura; ideal: 500 ou mais.
- Variar solo, palha, capim, sol, sombra, horário e celular. Incluir fotos sem nenhum grão.
- Sempre com o gabarito, de cima. Separar 20% das fotos (de pontos diferentes) só para teste.

## 2. Rotulagem (Roboflow, plano gratuito: confira as condições atuais; dados podem ficar públicos)
- Criar projeto "Object Detection", enviar as fotos e desenhar uma caixa em cada grão.
- Uma classe por cultura/cor (mungo_verde, mungo_preto...).
- Rotular a foto recortada no gabarito ajuda, pois os grãos são pequenos.

## 3. Treino (Google Colab com GPU)
```python
!pip install ultralytics
# baixe o dataset no formato YOLO pelo código que o Roboflow fornece
from ultralytics import YOLO
model = YOLO('yolo11n.pt')
model.train(data='/content/dataset/data.yaml', imgsz=960, epochs=100, batch=8)
model.val(split='test')
model.export(format='onnx', imgsz=960)
```
Confira a licença do Ultralytics (AGPL) antes de uso comercial.

## 4. Levar para o app
Substitua `model/grao.onnx` (o `treino/treinar.py` já faz isso) e mude a versão do cache em `sw.js`.

## 5. Medir
Em fotos nunca usadas no treino, anotar: contagem manual, contagem do app, acertos e marcas erradas.
Calcular erro médio absoluto, % de grãos encontrados e % de marcas corretas. Comparar com a tabela do README.
