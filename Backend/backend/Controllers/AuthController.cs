using System.Collections.Generic;
using System.Security.Claims;
using System.Threading.Tasks;
using backend.DTOs.Auth;
using backend.Helpers;
using backend.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

namespace backend.Controllers;

[ApiController]
[Route("api/auth")]
public class AuthController : ControllerBase
{
    private readonly AuthService _auth;
    public AuthController(AuthService auth) => _auth = auth;

    private string UserId => User.FindFirstValue(ClaimTypes.NameIdentifier)!;

    [HttpPost("register")]
    [EnableRateLimiting("auth")]
    public async Task<IActionResult> Register(RegisterRequest req)
    {
        var (result, errors) = await _auth.RegisterAsync(req);
        if (result is null)
            return BadRequest(ApiResponse.Fail("Registration failed.",
                new Dictionary<string, string[]> { ["errors"] = errors.ToArray() }));
        return StatusCode(StatusCodes.Status201Created, result);
    }

    [HttpPost("login")]
    [EnableRateLimiting("auth")]
    public async Task<IActionResult> Login(LoginRequest req)
    {
        var result = await _auth.LoginAsync(req);
        return result is null ? Unauthorized(ApiResponse.Fail("Invalid email or password.")) : Ok(result);
    }

    [HttpPost("refresh")]
    [EnableRateLimiting("auth")]
    public async Task<IActionResult> Refresh(RefreshTokenRequest req)
    {
        var result = await _auth.RefreshAsync(req.RefreshToken);
        return result is null ? Unauthorized(ApiResponse.Fail("Invalid or expired refresh token.")) : Ok(result);
    }

    [Authorize]
    [HttpPost("logout")]
    public async Task<IActionResult> Logout(RefreshTokenRequest? req)
    {
        await _auth.RevokeRefreshTokenAsync(UserId, req?.RefreshToken);
        return NoContent();
    }

    [Authorize]
    [HttpGet("me")]
    public async Task<IActionResult> Me()
    {
        var dto = await _auth.GetUserDtoAsync(UserId);
        return dto is null ? Unauthorized() : Ok(dto);
    }

    [Authorize]
    [HttpPut("me")]
    public async Task<IActionResult> UpdateProfile(UpdateProfileRequest req)
    {
        var (dto, errors) = await _auth.UpdateProfileAsync(UserId, req);
        if (dto is null)
            return BadRequest(ApiResponse.Fail("Could not update profile.",
                new Dictionary<string, string[]> { ["errors"] = errors.ToArray() }));
        return Ok(dto);
    }

    [Authorize]
    [HttpPost("change-password")]
    public async Task<IActionResult> ChangePassword(ChangePasswordRequest req)
    {
        var (ok, errors) = await _auth.ChangePasswordAsync(UserId, req);
        if (!ok)
            return BadRequest(ApiResponse.Fail("Password change failed.",
                new Dictionary<string, string[]> { ["errors"] = errors.ToArray() }));
        return Ok(new { message = "Password updated successfully. Please sign in again on other devices." });
    }

    [HttpPost("forgot-password")]
    [EnableRateLimiting("auth")]
    public async Task<IActionResult> ForgotPassword(ForgotPasswordRequest req)
    {
        var devToken = await _auth.CreatePasswordResetTokenAsync(req.Email);
        // Never leak account existence; in Development, include resetToken so local flows can be tested without SMTP
        return Ok(new
        {
            message = "If an account exists for that email, password reset instructions have been issued.",
            devResetToken = devToken
        });
    }

    [HttpPost("reset-password")]
    [EnableRateLimiting("auth")]
    public async Task<IActionResult> ResetPassword(ResetPasswordRequest req)
    {
        var (ok, errors) = await _auth.ResetPasswordAsync(req);
        if (!ok)
            return BadRequest(ApiResponse.Fail("Password reset failed.",
                new Dictionary<string, string[]> { ["errors"] = errors.ToArray() }));
        return Ok(new { message = "Password has been reset successfully." });
    }
}
