"""
Compositor — assembles generated assets into a final video using FFmpeg.

Handles:
- Multi-track audio mixing (voiceover + music + SFX)
- Video concatenation (stitching clips together)
- Image-to-video (Ken Burns / crossfade for stills)
- Caption/subtitle burning
- Final export (H.264, H.265, ProRes)
"""
import os
import shutil
import subprocess
import tempfile

from rich.console import Console

from .ffmpeg_args import burn_caption_args, concat_args, export_args, image_to_video_args, mix_args

console = Console()


class Compositor:
    """FFmpeg-based timeline compositor."""

    def __init__(self, config):
        self.config = config
        self.ffmpeg = config.compositor.get("ffmpeg_path", "ffmpeg")
        self.ffprobe = self.ffmpeg.replace("ffmpeg", "ffprobe")
        self.default_fps = config.compositor.get("default_fps", 30)
        self.default_resolution = config.compositor.get("default_resolution", "1920x1080")
        self.default_format = config.compositor.get("default_format", "mp4")
        self.default_codec = config.compositor.get("default_codec", "h264")

    def _run_ffmpeg(self, args: list[str], desc: str = ""):
        """Run an FFmpeg command with error handling."""
        cmd = [self.ffmpeg, *args]
        console.print(f"[cyan]FFmpeg: {desc}...[/cyan]")
        result = subprocess.run(cmd, check=False, capture_output=True, text=True)
        if result.returncode != 0:
            console.print(f"[red]FFmpeg error: {result.stderr[-500:]}[/red]")
            raise RuntimeError(f"FFmpeg failed: {result.stderr[-300:]}")
        return result

    def image_to_video(
        self,
        image_path: str,
        output_path: str,
        duration_s: float = 5.0,
        zoom: float = 1.1,  # Ken Burns zoom factor
        fps: int = 30,
    ) -> str:
        """
        Convert a still image to a video clip with Ken Burns effect.

        Args:
            image_path: Source image
            output_path: Output video path (.mp4)
            duration_s: How long to hold the image
            zoom: Zoom factor (1.0 = no zoom, 1.1 = slow zoom in)
            fps: Frame rate

        Returns:
            Path to the generated video
        """
        width, height = self.default_resolution.split("x")
        self._run_ffmpeg(
            image_to_video_args(
                image_path,
                output_path,
                width=width,
                height=height,
                duration_s=duration_s,
                zoom=zoom,
                fps=fps,
            ),
            desc=f"Image→video ({os.path.basename(image_path)}, {duration_s}s)",
        )
        console.print(f"[green]✓ Image→video: {output_path}[/green]")
        return output_path

    def concat_videos(self, video_paths: list[str], output_path: str) -> str:
        """
        Concatenate multiple video clips into one.

        Args:
            video_paths: List of video file paths
            output_path: Output file path

        Returns:
            Path to the concatenated video
        """
        if len(video_paths) == 1:
            shutil.copy(video_paths[0], output_path)
            return output_path

        fd, list_name = tempfile.mkstemp(suffix=".txt", dir=self.config.temp_dir)
        try:
            with os.fdopen(fd, "w", encoding="utf-8") as temp_list:
                for path in video_paths:
                    temp_list.write(f"file '{os.path.abspath(path)}'\n")
            self._run_ffmpeg(
                concat_args(list_name, output_path),
                desc=f"Concat {len(video_paths)} clips",
            )
        finally:
            os.unlink(list_name)

        console.print(f"[green]✓ Concatenated {len(video_paths)} clips → {output_path}[/green]")
        return output_path

    def mix_audio(
        self,
        video_path: str,
        audio_paths: list[tuple],
        output_path: str,
        duck_factor: float = 0.3,  # Lower music volume under voiceover
    ) -> str:
        """
        Mix audio tracks onto a video.

        Args:
            video_path: The video to add audio to
            audio_paths: List of (audio_path, track_type) where track_type is
                         "voiceover" | "music" | "sfx"
            output_path: Output file path
            duck_factor: How much to lower non-voiceover audio when voiceover is present

        Returns:
            Path to the output video
        """
        if not audio_paths:
            return video_path

        self._run_ffmpeg(
            mix_args(video_path, audio_paths, output_path, duck_factor),
            desc=f"Mix {len(audio_paths)} audio tracks",
        )
        console.print(f"[green]✓ Audio mixed: {output_path}[/green]")
        return output_path

    def burn_captions(
        self,
        video_path: str,
        subtitle_path: str,
        output_path: str,
        style: str = "bold",
    ) -> str:
        """
        Burn subtitle/caption file into video.

        Args:
            video_path: Input video
            subtitle_path: .srt or .ass subtitle file
            output_path: Output video with burned captions
            style: Caption style preset

        Returns:
            Path to output video
        """
        self._run_ffmpeg(
            burn_caption_args(video_path, subtitle_path, output_path, style),
            desc=f"Burn captions ({style})",
        )
        console.print(f"[green]✓ Captions burned: {output_path}[/green]")
        return output_path

    def export_final(
        self,
        video_path: str,
        output_path: str,
        codec: str | None = None,
        quality: str = "high",  # "high" | "medium" | "web"
    ) -> str:
        """
        Final export with quality presets.

        Args:
            video_path: Input video
            output_path: Output path
            codec: Override codec (h264, h265, prores)
            quality: Quality preset

        Returns:
            Path to final exported video
        """
        chosen = codec or self.default_codec
        self._run_ffmpeg(
            export_args(video_path, output_path, chosen, quality),
            desc=f"Final export ({chosen}, {quality})",
        )
        console.print(f"[green]✓ Final export: {output_path}[/green]")
        return output_path
