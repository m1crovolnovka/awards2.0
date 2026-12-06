package com.groupawards.dto;

public final class AdminUserDtos {

    private AdminUserDtos() {
    }

    public record AdminUserView(
            Long id,
            Long telegramId,
            String username,
            String firstName,
            String lastName,
            String photoUrl,
            String role,
            long votesCast,
            long nominationsTotal
    ) {
    }
}