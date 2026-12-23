"""
반려견 분류 모델 (★ 여기만 바꾸면 됩니다 ★)

서버는 사진 한 장마다 classify() 를 부릅니다.
  - image     : PIL 이미지 (RGB)
  - candidates: 그 유치원에 다니는 반려견 목록
                [{"id": 3, "name": "보리", "breed": "푸들"}, ...]
돌려줄 값:
  (반려견 id, 확신도 0~1)   예) (3, 0.92)
  어느 반려견인지 모르면     (None, 확신도 또는 None)

모델이 준비되기 전에는 MODEL_READY = False 이고,
main.py 가 DRY_RUN 모드로 결과를 DB에 쓰지 않고 확인만 합니다.
"""

MODEL_READY = False

# 이 확신도보다 낮으면 '미분류'로 둡니다. (모델에 맞게 조정)
MIN_CONFIDENCE = 0.6

_model = None


def load_model():
    """서버가 켜질 때 한 번 모델을 불러옵니다.

    예) 모델 파일을 R2 에 올려 두고 내려받아 쓰기:
        from storage import download_file
        import torch
        path = download_file("models/dog_classifier.pt", "/tmp/models/dog_classifier.pt")
        _model = torch.load(path, map_location="cpu")
        _model.eval()
    """
    global _model
    if not MODEL_READY:
        return
    # TODO: 모델 불러오기 코드


def classify(image, candidates):
    """사진 한 장 → (반려견 id 또는 None, 확신도)"""
    if not MODEL_READY:
        raise RuntimeError("모델이 아직 준비되지 않았습니다. (classifier.py)")

    if not candidates:
        return None, None

    # TODO: 모델 예측 코드
    # 예) 이름을 맞히는 모델이라면:
    #   name, score = predict(_model, image)
    #   dog = next((d for d in candidates if d["name"] == name), None)
    #   if dog is None or score < MIN_CONFIDENCE:
    #       return None, score
    #   return dog["id"], score
    raise NotImplementedError
