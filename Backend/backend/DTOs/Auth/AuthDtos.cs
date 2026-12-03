using System;
using System.Collections.Generic;
using System.ComponentModel.DataAnnotations;

namespace backend.DTOs.Auth;

public class RegisterRequest
{
    [Required, MaxLength(150)] public string FullName { get; set; } = string.Empty;
    [Required, EmailAddress, MaxLength(256)] public string Email { get; set; } = string.Empty;
    [Required, MinLength(8), MaxLength(100)] public string Password { get; set; } = string.Empty;
    [MaxLength(30)] public string? PhoneNumber { get; set; }
}

public class LoginRequest
{
    [Required, EmailAddress] public string Email { get; set; } = string.Empty;
    [Required] public string Password { get; set; } = string.Empty;
}

public class RefreshTokenRequest
{
    [Required] public string RefreshToken { get; set; } = string.Empty;
}

public class UpdateProfileRequest
{
    [Required, MaxLength(200)] public string FullName { get; set; } = string.Empty;
    [RegularExpression(@"^(\+?[0-9\s\-]{7,20})?$", ErrorMessage = "Invalid phone number.")]
    [MaxLength(30)]
    public string? PhoneNumber { get; set; }
}

public class ChangePasswordRequest
{
    [Required] public string CurrentPassword { get; set; } = string.Empty;
    [Required, MinLength(8), MaxLength(100)] public string NewPassword { get; set; } = string.Empty;
}

public class ForgotPasswordRequest
{
    [Required, EmailAddress] public string Email { get; set; } = string.Empty;
}

public class ResetPasswordRequest
{
    [Required, EmailAddress] public string Email { get; set; } = string.Empty;
    [Required] public string Token { get; set; } = string.Empty;
    [Required, MinLength(8), MaxLength(100)] public string NewPassword { get; set; } = string.Empty;
}

public record UserDto(
    string Id,
    string FullName,
    string Email,
    IList<string> Roles,
    string? PhoneNumber = null,
    IReadOnlyList<string>? Permissions = null,
    bool IsActive = true);

public record AuthResponse(
    string Token,
    DateTime ExpiresAt,
    UserDto User,
    string? RefreshToken = null);
