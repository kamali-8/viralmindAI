"""Custom domain exceptions mapped to clear HTTP responses."""


class ViralMindError(Exception):
    def __init__(self, message: str, status_code: int = 500, code: str = "internal_error"):
        super().__init__(message)
        self.message = message
        self.status_code = status_code
        self.code = code


class OllamaUnavailableError(ViralMindError):
    def __init__(self, message: str):
        super().__init__(message, status_code=503, code="ollama_unavailable")


class ModelNotInstalledError(ViralMindError):
    def __init__(self, message: str):
        super().__init__(message, status_code=422, code="model_not_installed")


class AITimeoutError(ViralMindError):
    def __init__(self, message: str):
        super().__init__(message, status_code=504, code="ai_timeout")


class AIOutputError(ViralMindError):
    def __init__(self, message: str):
        super().__init__(message, status_code=502, code="invalid_ai_output")


class FileExtractionError(ViralMindError):
    def __init__(self, message: str, status_code: int = 400):
        super().__init__(message, status_code=status_code, code="file_extraction_error")


class DatabaseError(ViralMindError):
    def __init__(self, message: str):
        super().__init__(message, status_code=500, code="database_error")


class NotFoundError(ViralMindError):
    def __init__(self, message: str):
        super().__init__(message, status_code=404, code="not_found")
