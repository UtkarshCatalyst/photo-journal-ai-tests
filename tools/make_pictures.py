"""Creates the pictures for the demo. You do not need to run this: the pictures are saved in data/pictures.

It is the only Python file in the project, because the image library (diffusers) is Python only.
It needs about 12 GB of memory and a server processor or graphics card.

    pip install torch diffusers transformers accelerate pillow
    python tools/make_pictures.py FOLDER_WITH_STABLE_DIFFUSION_XL
"""
import json
import sys
from pathlib import Path

import torch
from diffusers import DiffusionPipeline, DPMSolverMultistepScheduler

DATA = Path(__file__).resolve().parent.parent / "data"

# The "model update" under test. Both versions use Stable Diffusion XL 1.0.
# picture-v2 is the kind of change a team makes to save time: far fewer drawing steps.
# The rerun is picture-v1 again with other random seeds. It shows how much scores move by luck.
RUNS = {
    "picture-v1": {"steps": 16, "guidance": 6.0, "seeds": [1, 2]},
    "picture-v2": {"steps": 7, "guidance": 3.0, "seeds": [1, 2]},
    "picture-v1-rerun": {"steps": 16, "guidance": 6.0, "seeds": [3, 4]},
}


def main(model_folder):
    pipe = DiffusionPipeline.from_pretrained(model_folder, dtype=torch.bfloat16)
    pipe.scheduler = DPMSolverMultistepScheduler.from_config(pipe.scheduler.config, use_karras_sigmas=True)
    pipe.set_progress_bar_config(disable=True)
    requests = json.loads((DATA / "picture-requests.json").read_text())
    for name, run in RUNS.items():
        folder = DATA / "pictures" / name
        folder.mkdir(parents=True, exist_ok=True)
        for request in requests:
            for number, seed in enumerate(run["seeds"], start=1):
                target = folder / f"{request['id']}-{number}.jpg"
                if target.exists():
                    continue
                picture = pipe(
                    request["request"],
                    num_inference_steps=run["steps"],
                    guidance_scale=run["guidance"],
                    height=768,
                    width=768,
                    generator=torch.Generator().manual_seed(seed),
                ).images[0]
                picture.save(target, quality=88)
                print(target, flush=True)


main(sys.argv[1])
