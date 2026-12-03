using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Security.Cryptography;
using System.Text;
using backend.Data;
using backend.DTOs.Auth;
using backend.Helpers;
using backend.Models;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;

namespace backend.Services;

public class AuthService
{
    private readonly UserManager<ApplicationUser> _users;
    private readonly TechXpressDbContext _db;
    private readonly IConfiguration _config;
    private readonly IHostEnvironment _env;
    private readonly ILogger<AuthService> _logger;

    public AuthService(
        UserManager<ApplicationUser> users,
        TechXpressDbContext db,
        IConfiguration config,
        IHostEnvironment env,
        ILogger<AuthService> logger)
    {
        _users = users;
        _db = db;
        _config = config;
        _env = env;
        _logger = logger;
    }

    public async Task<(AuthResponse? Result, IEnumerable<string> Errors)> RegisterAsync(RegisterRequest req)
    {
        var user = new ApplicationUser
        {
            UserName = req.Email.Trim(),
            Email = req.Email.Trim(),
            FullName = req.FullName.Trim(),
            PhoneNumber = string.IsNullOrWhiteSpace(req.PhoneNumber) ? null : req.PhoneNumber.Trim(),
            IsActive = true
        };
        var create = await _users.CreateAsync(user, req.Password);
        if (!create.Succeeded) return (null, create.Errors.Select(e => e.Description));

        await _users.AddToRoleAsync(user, Roles.Customer);
        return (await BuildResponseAsync(user), Array.Empty<string>());
    }

    public async Task<AuthResponse?> LoginAsync(LoginRequest req)
    {
        var user = await _users.FindByEmailAsync(req.Email.Trim());
        if (user is null || !user.IsActive) return null;
        if (await _users.IsLockedOutAsync(user)) return null;

        if (!await _users.CheckPasswordAsync(user, req.Password))
        {
            await _users.AccessFailedAsync(user);
            return null;
        }
        await _users.ResetAccessFailedCountAsync(user);
        user.LastLoginAt = DateTime.UtcNow;
        await _users.UpdateAsync(user);
        return await BuildResponseAsync(user);
    }

    public async Task<AuthResponse?> RefreshAsync(string rawRefreshToken)
    {
        if (string.IsNullOrWhiteSpace(rawRefreshToken)) return null;
        var hash = HashToken(rawRefreshToken.Trim());

        var stored = await _db.RefreshTokens
            .Include(rt => rt.User)
            .FirstOrDefaultAsync(rt => rt.TokenHash == hash);

        if (stored is null || stored.RevokedAt is not null || stored.ExpiresAt <= DateTime.UtcNow)
            return null;

        if (!stored.User.IsActive || await _users.IsLockedOutAsync(stored.User))
            return null;

        var newRaw = GenerateSecureToken();
        var newHash = HashToken(newRaw);
        stored.RevokedAt = DateTime.UtcNow;
        stored.ReplacedByTokenHash = newHash;

        _db.RefreshTokens.Add(new RefreshToken
        {
            UserId = stored.UserId,
            TokenHash = newHash,
            CreatedAt = DateTime.UtcNow,
            ExpiresAt = DateTime.UtcNow.AddDays(_config.GetValue("Jwt:RefreshExpiryDays", 14))
        });

        await _db.SaveChangesAsync();
        return await BuildResponseWithRefreshTokenAsync(stored.User, newRaw);
    }

    public async Task RevokeRefreshTokenAsync(string userId, string? rawRefreshToken)
    {
        var now = DateTime.UtcNow;
        if (!string.IsNullOrWhiteSpace(rawRefreshToken))
        {
            var hash = HashToken(rawRefreshToken.Trim());
            await _db.RefreshTokens
                .Where(rt => rt.UserId == userId && rt.TokenHash == hash && rt.RevokedAt == null)
                .ExecuteUpdateAsync(s => s.SetProperty(rt => rt.RevokedAt, now));
        }
        else
        {
            await _db.RefreshTokens
                .Where(rt => rt.UserId == userId && rt.RevokedAt == null)
                .ExecuteUpdateAsync(s => s.SetProperty(rt => rt.RevokedAt, now));
        }
    }

    public async Task<UserDto?> GetUserDtoAsync(string userId)
    {
        var user = await _users.FindByIdAsync(userId);
        if (user is null || !user.IsActive) return null;
        return await ToUserDtoAsync(user);
    }

    public async Task<(UserDto? User, IEnumerable<string> Errors)> UpdateProfileAsync(string userId, UpdateProfileRequest req)
    {
        var user = await _users.FindByIdAsync(userId);
        if (user is null || !user.IsActive) return (null, new[] { "User not found." });

        user.FullName = req.FullName.Trim();
        user.PhoneNumber = string.IsNullOrWhiteSpace(req.PhoneNumber) ? null : req.PhoneNumber.Trim();
        var result = await _users.UpdateAsync(user);
        if (!result.Succeeded) return (null, result.Errors.Select(e => e.Description));

        return (await ToUserDtoAsync(user), Array.Empty<string>());
    }

    public async Task<(bool Ok, IEnumerable<string> Errors)> ChangePasswordAsync(string userId, ChangePasswordRequest req)
    {
        var user = await _users.FindByIdAsync(userId);
        if (user is null || !user.IsActive) return (false, new[] { "User not found." });

        var result = await _users.ChangePasswordAsync(user, req.CurrentPassword, req.NewPassword);
        if (!result.Succeeded) return (false, result.Errors.Select(e => e.Description));

        await RevokeRefreshTokenAsync(userId, null);
        return (true, Array.Empty<string>());
    }

    public async Task<string?> CreatePasswordResetTokenAsync(string email)
    {
        var user = await _users.FindByEmailAsync(email.Trim());
        if (user is null || !user.IsActive) return null;

        var token = await _users.GeneratePasswordResetTokenAsync(user);
        _logger.LogInformation("Password reset requested for user {UserId}.", user.Id);
        return _env.IsDevelopment() ? token : null;
    }

    public async Task<(bool Ok, IEnumerable<string> Errors)> ResetPasswordAsync(ResetPasswordRequest req)
    {
        var user = await _users.FindByEmailAsync(req.Email.Trim());
        if (user is null || !user.IsActive)
            return (false, new[] { "Invalid reset request." });

        var result = await _users.ResetPasswordAsync(user, req.Token, req.NewPassword);
        if (!result.Succeeded)
            return (false, result.Errors.Select(e => e.Description));

        await RevokeRefreshTokenAsync(user.Id, null);
        return (true, Array.Empty<string>());
    }

    private async Task<UserDto> ToUserDtoAsync(ApplicationUser user)
    {
        var roles = await _users.GetRolesAsync(user);
        var permissions = Permissions.GetPermissionsForRoles(roles);
        return new UserDto(user.Id, user.FullName, user.Email!, roles, user.PhoneNumber, permissions, user.IsActive);
    }

    private async Task<AuthResponse> BuildResponseAsync(ApplicationUser user)
    {
        var rawRefresh = GenerateSecureToken();
        _db.RefreshTokens.Add(new RefreshToken
        {
            UserId = user.Id,
            TokenHash = HashToken(rawRefresh),
            CreatedAt = DateTime.UtcNow,
            ExpiresAt = DateTime.UtcNow.AddDays(_config.GetValue("Jwt:RefreshExpiryDays", 14))
        });
        await _db.SaveChangesAsync();

        return await BuildResponseWithRefreshTokenAsync(user, rawRefresh);
    }

    private async Task<AuthResponse> BuildResponseWithRefreshTokenAsync(ApplicationUser user, string rawRefresh)
    {
        var roles = await _users.GetRolesAsync(user);
        var permissions = Permissions.GetPermissionsForRoles(roles);
        var claims = new List<Claim>
        {
            new(ClaimTypes.NameIdentifier, user.Id),
            new(ClaimTypes.Email, user.Email!),
            new(ClaimTypes.Name, user.FullName)
        };
        claims.AddRange(roles.Select(r => new Claim(ClaimTypes.Role, r)));
        claims.AddRange(permissions.Select(p => new Claim("permission", p)));

        var key = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(_config["Jwt:Key"]!));
        var expires = DateTime.UtcNow.AddMinutes(_config.GetValue("Jwt:ExpiryMinutes", 120));
        var token = new JwtSecurityToken(
            issuer: _config["Jwt:Issuer"],
            audience: _config["Jwt:Audience"],
            claims: claims,
            expires: expires,
            signingCredentials: new SigningCredentials(key, SecurityAlgorithms.HmacSha256));

        return new AuthResponse(
            new JwtSecurityTokenHandler().WriteToken(token),
            expires,
            new UserDto(user.Id, user.FullName, user.Email!, roles, user.PhoneNumber, permissions, user.IsActive),
            rawRefresh);
    }

    private static string GenerateSecureToken() =>
        Convert.ToBase64String(RandomNumberGenerator.GetBytes(48));

    private static string HashToken(string raw)
    {
        var bytes = SHA256.HashData(Encoding.UTF8.GetBytes(raw));
        return Convert.ToHexString(bytes);
    }
}
