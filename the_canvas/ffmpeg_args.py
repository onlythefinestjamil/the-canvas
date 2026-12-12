"""FFmpeg argument lists for the compositor. No process is started here."""


def image_to_video_args(
    image_path: str,
    output_path: str,
    *,
    width: str,
    height: str,
    duration_s: float,
    zoom: float,
    fps: int,
) -> list[str]:
    video_filter = (
        f"scale={width}:{height}:force_original_aspect_ratio=increase,"
        f"crop={width}:{height},"
        f"zoompan=z='min(zoom+0.0015,{zoom})':d={int(duration_s * fps)}:s={width}x{height}:fps={fps}"
    )
    return [
        "-y", "-loop", "1", "-i", image_path,
        "-vf", video_filter,
        "-t", str(duration_s),
        "-c:v", "libx264", "-pix_fmt", "yuv420p",
        "-r", str(fps),
        output_path,
    ]


def concat_args(list_path: str, output_path: str) -> list[str]:
    return [
        "-y", "-f", "concat", "-safe", "0",
        "-i", list_path,
        "-c", "copy",
        output_path,
    ]


def mix_args(
    video_path: str,
    audio_paths: list[tuple[str, str]],
    output_path: str,
    duck_factor: float,
) -> list[str]:
    inputs = ["-i", video_path]
    for path, _track_type in audio_paths:
        inputs.extend(["-i", path])

    filters: list[str] = []
    input_idx = 1
    has_voiceover = any(track_type == "voiceover" for _path, track_type in audio_paths)
    for index, (_path, track_type) in enumerate(audio_paths):
        if track_type == "voiceover":
            filters.append(f"[{input_idx}:a]volume=1.0[a{index}]")
        elif track_type == "music" and has_voiceover:
            filters.append(f"[{input_idx}:a]volume={duck_factor}[a{index}]")
        else:
            filters.append(f"[{input_idx}:a]volume=0.5[a{index}]")
        input_idx += 1

    labels = "".join(f"[a{index}]" for index in range(len(audio_paths)))
    filters.append(f"{labels}amix=inputs={len(audio_paths)}:duration=longest[mix]")
    return [
        "-y",
        *inputs,
        "-filter_complex", ";".join(filters),
        "-map", "0:v",
        "-map", "[mix]",
        "-c:v", "copy",
        "-c:a", "aac", "-b:a", "192k",
        "-shortest",
        output_path,
    ]


_CAPTION_STYLES = {
    "bold": "Fontsize=24,PrimaryColour=&H00FFFFFF,OutlineColour=&H00000000,BorderStyle=1,Outline=2,Shadow=1",
    "hud": "Fontsize=20,PrimaryColour=&H0000E5FF,OutlineColour=&H00000000,BorderStyle=1,Outline=2,Shadow=0",
    "clean": "Fontsize=22,PrimaryColour=&H00FFFFFF,OutlineColour=&H00000000,BorderStyle=1,Outline=1,Shadow=0",
}


def burn_caption_args(video_path: str, subtitle_path: str, output_path: str, style: str) -> list[str]:
    subtitle_style = _CAPTION_STYLES.get(style, _CAPTION_STYLES["bold"])
    return [
        "-y", "-i", video_path,
        "-vf", f"subtitles={subtitle_path}:force_style='{subtitle_style}'",
        "-c:a", "copy",
        "-c:v", "libx264", "-preset", "medium", "-crf", "18",
        output_path,
    ]


_EXPORT_PRESETS = {
    "high": {"preset": "slow", "crf": "16", "b:a": "320k"},
    "medium": {"preset": "medium", "crf": "20", "b:a": "192k"},
    "web": {"preset": "fast", "crf": "24", "b:a": "128k"},
}

_CODEC_MAP = {
    "h264": ("libx264", "yuv420p"),
    "h265": ("libx265", "yuv420p"),
    "prores": ("prores_ks", "yuv422p10le"),
}


def export_args(video_path: str, output_path: str, codec: str, quality: str) -> list[str]:
    settings = _EXPORT_PRESETS.get(quality, _EXPORT_PRESETS["high"])
    vcodec, pix_fmt = _CODEC_MAP.get(codec, ("libx264", "yuv420p"))
    return [
        "-y", "-i", video_path,
        "-c:v", vcodec, "-preset", settings["preset"], "-crf", settings["crf"],
        "-pix_fmt", pix_fmt,
        "-c:a", "aac", "-b:a", settings["b:a"],
        output_path,
    ]
