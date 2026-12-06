package com.groupawards.service;

import com.groupawards.dto.AdminUserDtos.AdminUserView;
import com.groupawards.entity.AppUser;
import com.groupawards.entity.Role;
import com.groupawards.repository.AppUserRepository;
import com.groupawards.repository.NominationRepository;
import com.groupawards.repository.VoteRepository;
import com.groupawards.util.ApiException;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Comparator;
import java.util.List;

@Service
@RequiredArgsConstructor
public class AdminUserService {

    private final AppUserRepository userRepository;
    private final VoteRepository voteRepository;
    private final NominationRepository nominationRepository;

    @Transactional(readOnly = true)
    public List<AdminUserView> listVoters() {
        long nominationsTotal = nominationRepository.count();
        return userRepository.findAll().stream()
                .filter(u -> u.getRole() == Role.USER)
                .sorted(Comparator.comparing(AppUser::getCreatedAt).reversed())
                .map(u -> toView(u, nominationsTotal))
                .toList();
    }

    @Transactional
    public void deleteUser(Long id) {
        AppUser user = userRepository.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "User not found"));
        if (user.getRole() == Role.ADMIN) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Cannot delete admin");
        }
        voteRepository.deleteByUserId(id);
        userRepository.delete(user);
    }

    private AdminUserView toView(AppUser u, long nominationsTotal) {
        String display = u.getUsername() != null ? u.getUsername() : u.getFirstName();
        return new AdminUserView(
                u.getId(),
                u.getTelegramId(),
                display,
                u.getFirstName(),
                u.getLastName(),
                u.getPhotoUrl(),
                u.getRole().name(),
                voteRepository.countByUserId(u.getId()),
                nominationsTotal
        );
    }
}